import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Brand, Language, Notice, Panel } from "../components/common";
import { operator, readiness, LEGAL_VERSION } from "../lib/operator";
import lao from "../locales/legal.lo.json";
import english from "../locales/legal.en.json";

export function LegalLinks() {
  const { t } = useTranslation();
  return (
    <nav className="legal-links" aria-label={t("Service information")}>
      <Link to="/terms">{t("Terms and conditions")}</Link>
      <Link to="/privacy">{t("Privacy policy")}</Link>
    </nav>
  );
}
export function OperatorDetails() {
  const { t } = useTranslation();
  return (
    <dl className="operator-details">
      <div>
        <dt>{t("Service operator")}</dt>
        <dd>{operator.legalName || t("Not yet published")}</dd>
      </div>
      <div>
        <dt>{t("Support contact")}</dt>
        <dd>
          {operator.contactEmail && (
            <a href={"mailto:" + operator.contactEmail}>
              {operator.contactEmail}
            </a>
          )}
          {operator.contactPhone && <span>{operator.contactPhone}</span>}
          {!operator.contactEmail &&
            !operator.contactPhone &&
            t("Not yet published")}
        </dd>
      </div>
      {operator.address && (
        <div>
          <dt>{t("Address")}</dt>
          <dd>{operator.address}</dd>
        </div>
      )}
    </dl>
  );
}
export function LegalText({ kind }: { kind: "terms" | "privacy" }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language.startsWith("en") ? "en" : "lo";
  const content = language === "en" ? english : lao;
  const policy =
    kind === "terms" ? operator.refundPolicy : operator.retentionPolicy;
  return (
    <article className="legal-document">
      {!readiness.legal && (
        <Notice>
          {t(
            "Draft: operator details and policies are not finalized. Do not transfer subscription fees until payment details and terms are published.",
          )}
        </Notice>
      )}
      <p className="legal-version">
        {t("Document version")}: {LEGAL_VERSION} ·{" "}
        {readiness.legal
          ? `${t("Approved on")}: ${operator.legalApprovedOn}`
          : t("Draft — not yet approved")}
      </p>
      <section>
        <h3>{t("Service operator and contact")}</h3>
        <OperatorDetails />
      </section>
      {content[kind].map((section, index) => (
        <section key={section.title}>
          <h3>
            {index + 1}. {section.title}
          </h3>
          <p>{section.body}</p>
        </section>
      ))}
      <section>
        <h3>
          {t(
            kind === "terms"
              ? "Refund and cancellation policy"
              : "Data retention after account closure",
          )}
        </h3>
        <p>
          {policy[language] ||
            policy.lo ||
            t(
              "Not yet determined by the operator. This draft does not promise a refund rule or a data deletion deadline.",
            )}
        </p>
      </section>
      {kind === "terms" && (
        <p>
          {t(
            "Material changes will be identified by a new document version. The operator must define how affected users will be informed before commercial release.",
          )}
        </p>
      )}
    </article>
  );
}
export function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const { t } = useTranslation();
  return (
    <div className="legal-shell">
      <header className="auth-site-header">
        <Link to="/" aria-label="HOMORA">
          <Brand />
        </Link>
        <Language />
      </header>
      <main className="legal-main">
        <Link to="/">← {t("Back to app")}</Link>
        <h1>
          {t(kind === "terms" ? "Terms and conditions" : "Privacy policy")}
        </h1>
        <LegalLinks />
        <LegalText kind={kind} />
      </main>
    </div>
  );
}
export function SupportInformation() {
  const { t } = useTranslation();
  return (
    <Panel title={t("Service information")}>
      <OperatorDetails />
      <LegalLinks />
      <p>
        {t(
          "For rental record corrections, contact your property owner or manager. Full export and account deletion are not available as self-service actions; contact the service operator to discuss a request.",
        )}
      </p>
    </Panel>
  );
}
export function SubscriptionPaymentInformation() {
  const { t } = useTranslation();
  return (
    <div className="subscription-payment-information">
      <OperatorDetails />
      <p>
        {t(
          "This payment is for HOMORA membership, not tenant rent. Uploading a slip requests manual review. Only approval adds 30 days; no money is debited automatically.",
        )}
      </p>
      {readiness.payments ? (
        <dl className="review">
          <div>
            <dt>{t("Bank")}</dt>
            <dd>{operator.bank.name}</dd>
          </div>
          <div>
            <dt>{t("Account holder")}</dt>
            <dd>{operator.bank.accountName}</dd>
          </div>
          <div>
            <dt>{t("Account number")}</dt>
            <dd>{operator.bank.accountNumber}</dd>
          </div>
          <div>
            <dt>{t("Recipient checked on")}</dt>
            <dd>{operator.bank.verifiedOn}</dd>
          </div>
        </dl>
      ) : (
        <Notice>
          {t(
            "Subscription payments are not open: verified recipient details and approved service policies have not been published. Do not transfer money yet.",
          )}
        </Notice>
      )}
      <LegalLinks />
    </div>
  );
}
