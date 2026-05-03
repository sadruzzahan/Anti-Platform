import LegalPage from "@/components/legal/LegalPage";

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      description="What we collect, what we don't, why, and how to get any of it back or delete it. The short version: your data lives in your Vault, encrypted; we never sell it."
      path="/privacy"
      effective="2026-05-01"
    >
      <h2>1. Who we are</h2>
      <p>
        The Anti-Platform ("we", "us") is operated by Anti-Platform Labs.
        We act as the <strong>data controller</strong> for the small amount
        of account data we collect to run the service, and as a{" "}
        <strong>data processor</strong> for the larger volume of data you
        choose to import into your Personal Data Vault.
      </p>
      <p>
        Contact for privacy questions: <a href="mailto:privacy@anti-platform.dev">privacy@anti-platform.dev</a>.
      </p>

      <h2>2. Plain-language summary</h2>
      <ul>
        <li>You can sign up with just an email address.</li>
        <li>Your imported personal data is encrypted at rest with AES-256-GCM. The keys are managed by us today; per-user keys are on the roadmap.</li>
        <li>We never sell your personal data, and we never share it with advertisers without your explicit, per-engagement consent.</li>
        <li>You can export everything you've stored at any time as a single JSON archive, or delete your account and have it purged within 30 days.</li>
        <li>We use a privacy-first analytics tool (no cookies, no IP storage, no cross-site tracking) and only after you opt in.</li>
      </ul>

      <h2>3. What we collect</h2>
      <h3>Account data (controller)</h3>
      <ul>
        <li>Email address (for sign-in and transactional notifications).</li>
        <li>Display name, optional avatar.</li>
        <li>Hashed password OR an OAuth subject identifier from your sign-in provider — never the upstream account's password.</li>
        <li>Session cookies (HTTP-only, SameSite=Lax) used only to keep you signed in.</li>
        <li>Server logs containing request paths, response codes, durations, and a coarse IP-derived country code, retained 30 days for security and debugging.</li>
      </ul>
      <h3>Vault data (processor — you control it)</h3>
      <ul>
        <li>Connections you've authorised to upstream platforms (e.g. GitHub, Twitter), including the encrypted upstream account identifier and a blind-index hash for de-duplication.</li>
        <li>Activity records imported from those platforms when you ask the Agent to ingest them.</li>
        <li>Agent preferences: your stated goals, values, and content filters (encrypted at rest).</li>
        <li>Marketplace listings you publish and the engagement events that result.</li>
      </ul>
      <h3>Payment data</h3>
      <p>
        We do not store full card numbers. Payouts and engagement payments
        are processed by Stripe; we receive only the metadata required to
        reconcile a transaction (amount, currency, status, last 4 digits).
      </p>

      <h2>4. Why we collect each thing (lawful basis)</h2>
      <ul>
        <li><strong>Contract</strong> — account data and Vault data are needed to provide the service you signed up for.</li>
        <li><strong>Legitimate interest</strong> — server logs and basic security telemetry, balanced against your right to privacy by retention limits and IP truncation.</li>
        <li><strong>Consent</strong> — analytics, marketing email, and any data shared with a third-party buyer through the Marketplace.</li>
        <li><strong>Legal obligation</strong> — financial records related to payouts (kept for 7 years).</li>
      </ul>

      <h2>5. Who we share data with</h2>
      <ul>
        <li><strong>Sub-processors</strong> we use to run the service: our hosting provider (Replit), our managed Postgres provider, Stripe (payments), and our transactional email provider. We have data-processing agreements in place with each.</li>
        <li><strong>Marketplace buyers</strong> — only and exactly the data points you select for a given listing, only for the duration you choose, and only after you confirm the engagement.</li>
        <li><strong>Government / law enforcement</strong> — only on a valid legal order, and we'll notify you unless legally barred from doing so.</li>
      </ul>
      <p>
        We do <strong>not</strong> sell or rent your personal data. The
        Marketplace is a consent-based, per-engagement licensing system —
        you remain the controller.
      </p>

      <h2>6. International transfers</h2>
      <p>
        Our primary infrastructure is hosted in the United States. If you
        are in the EEA, UK, or Switzerland, transfers are protected by the
        Standard Contractual Clauses and supplementary measures (encryption
        in transit and at rest). A copy of the SCCs and our list of
        sub-processors is available on request.
      </p>

      <h2>7. How long we keep things</h2>
      <ul>
        <li>Account data: until you delete your account.</li>
        <li>Vault data: until you delete it from the Vault, or 30 days after account deletion, whichever comes first.</li>
        <li>Server logs: 30 days.</li>
        <li>Financial records: 7 years.</li>
        <li>Soft-deleted rows are tombstoned immediately and purged in the next nightly job, no later than 30 days.</li>
      </ul>

      <h2>8. Your rights</h2>
      <p>
        Under GDPR/UK-GDPR (and similar rights in California, Brazil,
        Canada, etc.) you can:
      </p>
      <ul>
        <li>Access, correct, or export your data — directly from the Account → Data tab.</li>
        <li>Delete your account and all data attached to it.</li>
        <li>Restrict or object to processing for analytics or marketing.</li>
        <li>Withdraw consent for any Marketplace engagement, going forward.</li>
        <li>Lodge a complaint with your local supervisory authority.</li>
      </ul>
      <p>
        We respond to verified requests within 30 days, free of charge,
        for the first request in any 12-month window.
      </p>

      <h2>9. Security</h2>
      <p>
        See our <a href="/security">Security overview</a> for the
        technical and organisational measures we take. The short version:
        TLS in transit, AES-256-GCM at rest, principle-of-least-privilege
        access, audit logging on every Vault read, and a public bug
        bounty.
      </p>

      <h2>10. Children</h2>
      <p>
        The service is not directed to children under 16, and we do not
        knowingly process their data. If you believe a child has signed up,
        contact us and we will delete the account.
      </p>

      <h2>11. Changes to this policy</h2>
      <p>
        Material changes are announced at least 30 days in advance via
        email and a banner in the app. The current version is dated above;
        prior versions are available on request.
      </p>
    </LegalPage>
  );
}
