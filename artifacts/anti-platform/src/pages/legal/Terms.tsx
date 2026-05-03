import LegalPage from "@/components/legal/LegalPage";

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      description="The agreement between you and Anti-Platform Labs. Plain English where possible, lawyer-grade where required."
      path="/terms"
      effective="2026-05-01"
    >
      <h2>1. Agreement</h2>
      <p>
        These Terms govern your access to and use of The Anti-Platform
        (the "Service") provided by Anti-Platform Labs ("we"). By creating
        an account or using the Service, you agree to these Terms and to
        our <a href="/privacy">Privacy Policy</a>. If you don't agree,
        don't use the Service.
      </p>

      <h2>2. Eligibility</h2>
      <p>
        You must be at least 16 years old (or the age of digital consent
        in your country, whichever is higher) to use the Service. If you
        are using the Service on behalf of an organisation, you represent
        that you have authority to bind that organisation.
      </p>

      <h2>3. Your account</h2>
      <p>
        You are responsible for keeping your sign-in credentials secure
        and for all activity that occurs under your account. Notify us
        immediately at <a href="mailto:security@anti-platform.dev">security@anti-platform.dev</a>{" "}
        if you suspect unauthorised access.
      </p>

      <h2>4. What the Service does</h2>
      <ul>
        <li><strong>Vault</strong> — stores personal data you import from upstream platforms, encrypted at rest, under your control.</li>
        <li><strong>Agent</strong> — an automation layer that acts on your stated preferences (goals, values, filters).</li>
        <li><strong>Marketplace</strong> — lets you license specific Vault data to verified buyers in exchange for compensation, on terms you set per listing.</li>
        <li><strong>Engagement</strong> — lets advertisers buy a measured slice of your attention at a rate you control.</li>
      </ul>

      <h2>5. Your content and grants to us</h2>
      <p>
        Data you store in the Vault remains yours. You grant us a limited,
        worldwide, royalty-free licence to store, encrypt, transmit, and
        process that data <em>solely</em> to operate the Service for you.
        We do not use your Vault data to train AI models.
      </p>
      <p>
        When you publish a Marketplace listing, you grant the specific
        buyer who accepts the listing the licence described in that
        listing — and nothing more. Each engagement is logged and
        revocable for future use.
      </p>

      <h2>6. Acceptable use</h2>
      <p>You agree not to:</p>
      <ul>
        <li>Upload data you don't own or have rights to share.</li>
        <li>Impersonate another person or misrepresent who you are.</li>
        <li>Use the Service to send spam, malware, or harassing content.</li>
        <li>Reverse engineer, scrape, or attempt to bypass rate limits other than via the documented API.</li>
        <li>Resell access to the Service without a written agreement with us.</li>
      </ul>
      <p>
        We may suspend or terminate accounts that violate these rules,
        with notice where reasonably possible.
      </p>

      <h2>7. Payments and payouts</h2>
      <p>
        Subscription fees, engagement payments, and Marketplace payouts
        are processed by Stripe. Payouts are issued on the schedule shown
        in your Earnings dashboard, subject to a minimum threshold and
        any tax withholding required by law. We may charge a platform fee
        of up to 10% of Marketplace and Engagement gross revenue, as
        disclosed at the time of each transaction.
      </p>
      <p>
        Subscriptions auto-renew until cancelled. You can cancel at any
        time from Account → Billing; access continues until the end of
        the current billing period.
      </p>

      <h2>8. Beta status</h2>
      <p>
        The Service is currently in beta. Features may change, break, or
        be removed. We will not make a breaking change to the Vault data
        format without at least 30 days' notice.
      </p>

      <h2>9. Disclaimer of warranties</h2>
      <p>
        EXCEPT AS REQUIRED BY LAW, THE SERVICE IS PROVIDED "AS IS" AND
        WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING
        WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE,
        AND NON-INFRINGEMENT. We do not warrant that the Service will be
        uninterrupted or error-free.
      </p>

      <h2>10. Limitation of liability</h2>
      <p>
        TO THE MAXIMUM EXTENT PERMITTED BY LAW, OUR TOTAL LIABILITY FOR
        ANY CLAIM ARISING OUT OF OR RELATED TO THE SERVICE IS LIMITED TO
        THE GREATER OF (A) THE FEES YOU PAID US IN THE 12 MONTHS BEFORE
        THE CLAIM AROSE, OR (B) USD $100. WE ARE NOT LIABLE FOR
        INDIRECT, INCIDENTAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES.
      </p>
      <p>
        Nothing in these Terms limits liability for fraud, gross
        negligence, or anything that cannot be limited by applicable law
        (which includes most consumer protections in the EU/UK).
      </p>

      <h2>11. Indemnity</h2>
      <p>
        You agree to indemnify us against third-party claims arising from
        data you upload that you didn't have the right to share, or from
        your violation of these Terms.
      </p>

      <h2>12. Governing law and disputes</h2>
      <p>
        These Terms are governed by the laws of the State of Delaware,
        USA, without regard to conflict-of-laws rules. Disputes will be
        resolved in the state or federal courts located in Delaware,
        except where mandatory consumer-protection law in your country
        provides otherwise.
      </p>

      <h2>13. Changes</h2>
      <p>
        We may update these Terms from time to time. Material changes are
        announced at least 30 days in advance via email and an in-app
        banner. Continued use after the effective date constitutes
        acceptance.
      </p>

      <h2>14. Contact</h2>
      <p>
        Legal notices: <a href="mailto:legal@anti-platform.dev">legal@anti-platform.dev</a>.
        General contact: <a href="/contact">contact form</a>.
      </p>
    </LegalPage>
  );
}
