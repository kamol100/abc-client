"use client";

import Link from "next/link";
import { Trans, useTranslation } from "react-i18next";
import { useCompany } from "@/context/company-provider";
import "@/components/marketing/about/about.css";
import Hl from "@/components/marketing/hl";

// Same ids as the nav's module menu (marketing.nav.modules) and the /features/<id> pages.
const MODULES = [
  "subscribers",
  "billing",
  "mikrotik",
  "olt",
  "noc",
  "messaging",
  "support",
  "resellers",
  "finance",
  "inventory",
  "reports",
  "portal",
] as const;

// The company behind the product, linked from the hero's first sentence (<webgen> in en.json and bn.json).
const WEBGEN_URL = "https://webgenbd.com";

const LOCAL_FACTS = ["payment", "btrc", "language", "brand", "routers", "olt"] as const;

export default function AboutPage() {
  const { t } = useTranslation();
  const { company } = useCompany();
  const name = company.name || "ISPTik";

  return (
    <div className="mkt-page mkt-about">
      <section className="mkt-section mkt-section--alt mkt-about-hero" aria-labelledby="about-title">
        <div className="mkt-container">
          <span className="mkt-label">{t("about_page.hero.label")}</span>
          <h1 id="about-title"><Hl k="about_page.hero.title" values={{ name }} /></h1>
          <p className="mkt-about-copy">
            <Trans i18nKey="about_page.hero.lead" components={{ webgen: <a href={WEBGEN_URL} target="_blank" rel="noopener noreferrer" /> }} />
          </p>
        </div>
      </section>

      <section className="mkt-section" aria-labelledby="about-modules">
        <div className="mkt-container">
          <span className="mkt-label">{t("about_page.modules.label")}</span>
          <h2 id="about-modules" className="mkt-about-h2">
            <Hl k="about_page.modules.title" />
            <span className="mkt-title-sub">{t("about_page.modules.sub")}</span>
          </h2>
          <p className="mkt-about-copy">{t("about_page.modules.lead")}</p>
          <ul className="mkt-about-index">
            {MODULES.map((id) => (
              <li key={id}>
                <Link href={`/features/${id}`} className="mkt-about-index__link">
                  <span className="mkt-about-index__name">{t(`marketing.nav.modules.${id}`)}</span>
                  <span className="mkt-about-index__note">{t(`marketing.nav.module_notes.${id}`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mkt-section mkt-section--alt" aria-labelledby="about-local">
        <div className="mkt-container mkt-about-split">
          <div>
            <span className="mkt-label">{t("about_page.local.label")}</span>
            <h2 id="about-local" className="mkt-about-h2">
              <Hl k="about_page.local.title" />
              <span className="mkt-title-sub">{t("about_page.local.sub")}</span>
            </h2>
            <p className="mkt-about-copy">{t("about_page.local.lead")}</p>
          </div>
          <dl className="mkt-about-spec">
            {LOCAL_FACTS.map((key) => (
              <div key={key} className="mkt-about-spec__row">
                <dt>{t(`about_page.local.rows.${key}.label`)}</dt>
                <dd>{t(`about_page.local.rows.${key}.value`)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mkt-night mkt-about-close" aria-labelledby="about-close">
        <div className="mkt-container">
          <span className="mkt-label">{t("about_page.close.label")}</span>
          <h2 id="about-close" className="mkt-about-h2">
            <Hl k="about_page.close.title" />
            <span className="mkt-title-sub">{t("about_page.close.sub")}</span>
          </h2>
          <p className="mkt-about-copy">{t("about_page.close.lead")}</p>
          <Link href="/demo-request" className="mkt-btn mkt-about-btn">
            {t("about_page.close.cta")}
          </Link>
        </div>
      </section>
    </div>
  );
}
