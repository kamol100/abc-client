"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { BUSINESS, LEGAL_PAGES, type LegalPageId } from "@/lib/marketing/business";
import "@/components/marketing/legal/legal.css";

/** One numbered section of a policy: paragraphs, then an optional list. Written in en.json and bn.json (`legal.<page>.sections`). */
type LegalSection = { title: string; body?: string[]; list?: string[] };

/**
 * A policy page of the marketing site (terms, return and refund, privacy, delivery). The text is
 * all in the language files; this only lays it out: the head, the other policies beside it, the
 * numbered sections and the business's own details at the end.
 */
export default function LegalPage({ page }: { page: LegalPageId }) {
  const { t } = useTranslation();
  const address = t("marketing.business.address");
  const read = t(`legal.${page}.sections`, { returnObjects: true });
  const sections: LegalSection[] = Array.isArray(read) ? (read as LegalSection[]) : [];

  return (
    <div className="mkt-page mkt-legal">
      <header className="mkt-section mkt-section--alt mkt-legal-head">
        <div className="mkt-container">
          <span className="mkt-label">{t("legal.label")}</span>
          <h1>{t(`legal.${page}.title`)}</h1>
          <p className="mkt-legal-copy">{t(`legal.${page}.lead`)}</p>
          <p className="mkt-legal-updated">{t("legal.updated")}</p>
        </div>
      </header>

      <div className="mkt-container mkt-legal-body">
        <nav className="mkt-legal-index" aria-label={t("legal.index_label")}>
          <ol>
            {LEGAL_PAGES.map((item) => (
              <li key={item.id}>
                <Link href={item.href} aria-current={item.id === page ? "page" : undefined}>
                  {t(`legal.${item.id}.title`)}
                </Link>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mkt-legal-sections">
          {sections.map((section, index) => (
            <section key={section.title} className="mkt-legal-section" aria-labelledby={`legal-${page}-${index + 1}`}>
              <h2 id={`legal-${page}-${index + 1}`}>
                {index + 1}. {section.title}
              </h2>
              {section.body?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              {section.list && (
                <ul>
                  {section.list.map((item) => <li key={item}>{item}</li>)}
                </ul>
              )}
            </section>
          ))}

          <section className="mkt-legal-section" aria-labelledby={`legal-${page}-contact`}>
            <h2 id={`legal-${page}-contact`}>
              {sections.length + 1}. {t("legal.contact.title")}
            </h2>
            <p>{t("legal.contact.lead")}</p>
            <dl className="mkt-legal-facts">
              <div>
                <dt>{t("marketing.business.address_label")}</dt>
                <dd>{address}</dd>
              </div>
              <div>
                <dt>{t("marketing.business.phone_label")}</dt>
                <dd>
                  <a href={`tel:${BUSINESS.phone}`}>{BUSINESS.phone}</a>
                </dd>
              </div>
              <div>
                <dt>{t("marketing.business.license_label")}</dt>
                <dd>{BUSINESS.tradeLicense}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
