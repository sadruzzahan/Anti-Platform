import LegalPage from "@/components/legal/LegalPage";

export default function DPAPage() {
  return (
    <LegalPage
      title="Data Processing Addendum"
      description="The data-processing terms that apply when you sign up as an organisation or are subject to GDPR/UK-GDPR/CCPA. Read alongside the Terms of Service."
      path="/dpa"
      effective="2026-05-01"
    >
      <h2>1. Scope</h2>
      <p>
        This Data Processing Addendum ("DPA") forms part of the{" "}
        <a href="/terms">Terms of Service</a> between you ("Customer",
        the controller) and Anti-Platform Labs ("Provider", the
        processor) for the personal data processed in connection with
        the Service. If your organisation is subject to GDPR, UK-GDPR,
        Swiss FADP, the California CCPA/CPRA, the Brazilian LGPD, or a
        comparable regime, this DPA applies automatically. Individual
        consumer accounts are governed by the <a href="/privacy">Privacy Policy</a> instead.
      </p>

      <h2>2. Subject matter and duration</h2>
      <p>
        Provider processes personal data on behalf of Customer to deliver
        the Service. Processing continues for the term of the
        subscription and for up to 30 days after termination, after
        which all Customer personal data is deleted in accordance with
        the deletion process described in the Privacy Policy.
      </p>

      <h2>3. Categories of data subjects and data</h2>
      <ul>
        <li><strong>Data subjects:</strong> Customer's end users who hold an Anti-Platform account.</li>
        <li><strong>Categories of data:</strong> identifiers (email, display name); authentication metadata; Vault contents (which may include any personal data the user chooses to import); preference data; transactional metadata; usage logs.</li>
        <li><strong>Special categories:</strong> only if a user voluntarily imports them. Provider does not request, infer, or process special-category data on its own initiative.</li>
      </ul>

      <h2>4. Provider's obligations</h2>
      <ul>
        <li>Process personal data only on documented instructions from Customer (the Service configuration constitutes such instructions).</li>
        <li>Ensure that personnel authorised to process the data are bound by confidentiality.</li>
        <li>Implement the technical and organisational measures described in our <a href="/security">Security Overview</a>, which form Annex II of this DPA.</li>
        <li>Assist Customer in responding to data-subject requests, security incidents, and DPIAs.</li>
        <li>Notify Customer without undue delay (and in any event within 72 hours) upon becoming aware of a personal-data breach affecting Customer's data.</li>
        <li>Make available all information necessary to demonstrate compliance and submit to audits, on reasonable notice.</li>
      </ul>

      <h2>5. Sub-processors</h2>
      <p>
        Customer authorises Provider to engage the sub-processors listed
        below. Provider will:
      </p>
      <ul>
        <li>Maintain a current list at <a href="/security#sub-processors">/security#sub-processors</a>.</li>
        <li>Notify Customer at least 30 days before adding or replacing a sub-processor.</li>
        <li>Impose data-protection terms on each sub-processor that are no less protective than this DPA.</li>
      </ul>
      <p>
        Customer may object to a new sub-processor on reasonable
        privacy-related grounds. If Provider cannot accommodate the
        objection, Customer may terminate the affected portion of the
        Service for a pro-rata refund.
      </p>

      <h2>6. International transfers</h2>
      <p>
        Where personal data is transferred from the EEA, UK, or
        Switzerland to a country without an adequacy decision, the
        Standard Contractual Clauses (Module Two: controller-to-processor)
        published by the European Commission and the UK ICO Addendum are
        incorporated by reference. Annex I and Annex II of those clauses
        are populated by §3 and §4 of this DPA respectively.
      </p>

      <h2>7. Customer obligations</h2>
      <p>
        Customer warrants that it has a lawful basis to provide the
        personal data to Provider, that it has notified its data subjects
        as required, and that its instructions to Provider comply with
        applicable data-protection law.
      </p>

      <h2>8. Liability</h2>
      <p>
        Each party's liability under this DPA is subject to the
        limitations in the Terms of Service. Nothing limits a data
        subject's right to compensation under Article 82 GDPR.
      </p>

      <h2>9. Governing law</h2>
      <p>
        This DPA is governed by the same law as the Terms of Service,
        except where mandatory data-protection law of the data subject's
        country applies.
      </p>

      <h2>10. Signature</h2>
      <p>
        Acceptance of the Terms of Service in your account dashboard
        constitutes acceptance of this DPA. A counter-signed PDF is
        available on request — email{" "}
        <a href="mailto:legal@anti-platform.dev">legal@anti-platform.dev</a>.
      </p>
    </LegalPage>
  );
}
