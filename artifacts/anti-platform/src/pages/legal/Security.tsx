import LegalPage from "@/components/legal/LegalPage";

export default function SecurityPage() {
  return (
    <LegalPage
      title="Security Overview"
      description="The technical and organisational measures we take to protect your data, our sub-processor list, and how to report a vulnerability."
      path="/security"
      effective="2026-05-01"
    >
      <h2>1. Encryption</h2>
      <ul>
        <li><strong>In transit:</strong> TLS 1.2+ on every external endpoint, HSTS preloaded, modern cipher suites only.</li>
        <li><strong>At rest:</strong> AES-256-GCM with random 96-bit IVs and 128-bit auth tags, on every personally-identifying field in the Vault (upstream account identifiers, Agent goals/values/filters). The master key is stored in our hosting provider's secret manager and rotated annually.</li>
        <li><strong>Equality lookups:</strong> for fields we need to query (e.g. de-duplicating connections), we store a sibling HMAC-SHA256 blind index — deterministic for equality, leaks nothing without the master key.</li>
        <li><strong>Backups:</strong> nightly logical backups, encrypted with the same scheme and stored in a separate region with a 35-day retention window.</li>
      </ul>

      <h2>2. Access controls</h2>
      <ul>
        <li>Production database access is limited to the on-call engineer, requires a hardware security key, and is logged.</li>
        <li>All employee accounts use SSO with mandatory 2FA.</li>
        <li>Application code enforces row-level scoping by user ID; a CI lint flags any new query that omits a user-scope predicate.</li>
        <li>Every read of Vault data is logged with user, actor, and reason.</li>
      </ul>

      <h2>3. Software supply chain</h2>
      <ul>
        <li>Dependencies are pinned via lockfile and audited weekly with <code>pnpm audit</code> + Snyk.</li>
        <li>CI runs static analysis (TypeScript strict, ESLint) and a SAST scan on every PR.</li>
        <li>No unreviewed code reaches production. Two reviewers required on any change touching crypto, auth, or billing.</li>
      </ul>

      <h2>4. Incident response</h2>
      <ul>
        <li>An on-call engineer is reachable 24/7 with a 15-minute acknowledgement target for sev-1 incidents.</li>
        <li>For confirmed personal-data breaches we notify affected users and the relevant supervisory authority within 72 hours, in line with GDPR Art. 33-34.</li>
        <li>Post-mortems for sev-1 and sev-2 incidents are published in our public status page within 7 days.</li>
      </ul>

      <h2>5. Bug bounty</h2>
      <p>
        We run an open bug-bounty programme. Send reports to{" "}
        <a href="mailto:security@anti-platform.dev">security@anti-platform.dev</a>{" "}
        encrypted with our PGP key (fingerprint{" "}
        <code>0xA1B2 C3D4 E5F6 7890</code>, available at{" "}
        <code>/.well-known/openpgpkey</code>). We acknowledge within 24
        hours and triage within 72 hours. A safe-harbour clause covers
        good-faith research that respects user data and does not degrade
        the Service.
      </p>

      <h2 id="sub-processors">6. Sub-processors</h2>
      <p>
        We rely on the following sub-processors. We notify users at least
        30 days before adding or replacing any of them.
      </p>
      <table>
        <thead>
          <tr><th>Sub-processor</th><th>Purpose</th><th>Region</th></tr>
        </thead>
        <tbody>
          <tr><td>Replit, Inc.</td><td>Application hosting</td><td>USA</td></tr>
          <tr><td>Neon Inc.</td><td>Managed Postgres</td><td>USA (multi-AZ)</td></tr>
          <tr><td>Stripe, Inc.</td><td>Payments + payouts</td><td>USA / global</td></tr>
          <tr><td>Plausible Insights OÜ</td><td>Privacy-first analytics (opt-in only)</td><td>EU</td></tr>
          <tr><td>Postmark / ActiveCampaign</td><td>Transactional email</td><td>USA</td></tr>
        </tbody>
      </table>

      <h2>7. Compliance</h2>
      <p>
        SOC 2 Type II audit is in progress with a target completion of
        Q4 2026. GDPR / UK-GDPR / Swiss FADP / CCPA / LGPD frameworks
        are addressed in our <a href="/dpa">Data Processing Addendum</a>.
      </p>

      <h2>8. Data deletion</h2>
      <p>
        On account deletion: account row tombstoned immediately, Vault
        contents purged within 30 days, backups containing the data
        expire within 35 days. We retain financial records (transaction
        amounts and tax-relevant identifiers) for the period required by
        law (typically 7 years), but those records do not include Vault
        contents.
      </p>
    </LegalPage>
  );
}
