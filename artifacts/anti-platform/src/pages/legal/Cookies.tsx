import LegalPage from "@/components/legal/LegalPage";

export default function CookiesPage() {
  return (
    <LegalPage
      title="Cookie Notice"
      description="We use the absolute minimum number of cookies necessary to keep you signed in. No advertising cookies. No cross-site tracking. Ever."
      path="/cookies"
      effective="2026-05-01"
    >
      <h2>1. What we set</h2>
      <p>
        The Anti-Platform sets exactly three categories of cookies, and
        most of the time only the first.
      </p>

      <h2>2. Strictly necessary cookies</h2>
      <table>
        <thead>
          <tr><th>Name</th><th>Purpose</th><th>Duration</th></tr>
        </thead>
        <tbody>
          <tr>
            <td><code>ap_session</code></td>
            <td>Keeps you signed in. HTTP-only, Secure, SameSite=Lax.</td>
            <td>30 days, sliding</td>
          </tr>
          <tr>
            <td><code>ap_csrf</code></td>
            <td>CSRF protection token paired with the session cookie.</td>
            <td>Session</td>
          </tr>
        </tbody>
      </table>
      <p>
        These cannot be turned off because the Service won't work
        without them. They contain no personal data beyond a random
        opaque identifier.
      </p>

      <h3>Local storage (not a cookie)</h3>
      <p>
        Your consent choice itself is stored in your browser's{" "}
        <strong>localStorage</strong> under the key{" "}
        <code>ap_consent</code> for up to 12 months, so we don't ask
        again on every visit. It is never transmitted to our servers
        and is cleared by the "Reset cookie choices" link below or by
        clearing site data in your browser.
      </p>

      <h2>3. Analytics (optional, opt-in)</h2>
      <p>
        If — and only if — you click "Allow analytics" on the consent
        banner, we record anonymised page-view events through{" "}
        <a href="https://plausible.io/data-policy" target="_blank" rel="noopener noreferrer">Plausible</a>,
        a privacy-first analytics tool that:
      </p>
      <ul>
        <li>Sets <strong>no cookies</strong>.</li>
        <li>Stores no IP addresses (a daily-rotated salted hash is used to count uniques).</li>
        <li>Does not enable cross-site tracking.</li>
      </ul>
      <p>
        If you opted in and change your mind, click "Reset cookie
        choices" at the bottom of the page.
      </p>

      <h2>4. Marketing</h2>
      <p>
        We do not set marketing or advertising cookies. We do not embed
        third-party trackers or social-media pixels. The contradiction of
        running an "anti-platform" while doing so would be insulting to
        you and to us.
      </p>

      <h2>5. Do Not Track</h2>
      <p>
        We honour the <code>DNT</code> request header and the Global
        Privacy Control (GPC) signal. If either is set, the analytics
        consent prompt is suppressed and analytics will not load.
      </p>

      <h2>6. Reset your choice</h2>
      <p>
        At any time you can clear our cookies by visiting your browser's
        site-settings page for our domain, or by clicking the "Reset
        cookie choices" link in the page footer. This will re-show the
        consent banner on your next visit.
      </p>

      <h2>7. Questions</h2>
      <p>
        Email <a href="mailto:privacy@anti-platform.dev">privacy@anti-platform.dev</a>.
      </p>
    </LegalPage>
  );
}
