"use client";

import "@/components/marketing/chrome.css";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useCompany } from "@/context/company-provider";
import { CLIENT_LOGIN_PATH } from "@/lib/auth/routes";
import { MODULE_IDS, PAGE_LINKS, moduleHref } from "@/app/(public)/public-top-nav";
import { BUSINESS, LEGAL_PAGES } from "@/lib/marketing/business";

/**
 * `platform`: the platform's own site, not an ISP's subdomain. There the footer also carries what the
 * business must show (lib/marketing/business.ts): its address with the postal code, its contact number
 * and trade licence number, and the links to its policies. An ISP's site shows that ISP's own contact.
 */
export default function PublicFooter({ platform = false }: { platform?: boolean }) {
  const { company, logoUrl } = useCompany();
  const { t } = useTranslation();
  const name = company.name ?? "ISPTik";
  const hasContact = platform || Boolean(company.address || company.phone || company.email);
  const address = platform ? t("marketing.business.address") : company.address;
  const phone = platform ? BUSINESS.phone : company.phone;
  // The pay pages are for paying a bill: no logo/name or demo request row there.
  const pathname = usePathname();
  const showTop = !(pathname === "/pay" || pathname?.startsWith("/pay/"));

  return (
    <footer className="mkt-foot">
      <div className="mkt-container">
        {showTop && (
          <div className="mkt-foot-top">
            <Link href="/home" className="mkt-foot-logo">
              <img src={logoUrl} alt={company.name ? "" : name} />
              {company.name && <span>{company.name}</span>}
            </Link>
            <Link href="/demo-request" className="mkt-btn">{t("marketing.nav.demo_request")}</Link>
          </div>
        )}

        <div className="mkt-foot-cols">
          <nav aria-labelledby="mkt-foot-pages">
            <h2 id="mkt-foot-pages" className="mkt-foot-head">{t("marketing.footer.pages")}</h2>
            <ul>
              <li><Link href="/features">{t("marketing.nav.features")}</Link></li>
              {PAGE_LINKS.map((item) => (
                <li key={item.href}><Link href={item.href}>{t(item.key)}</Link></li>
              ))}
              <li><Link href={CLIENT_LOGIN_PATH}>{t("marketing.nav.login")}</Link></li>
            </ul>
          </nav>

          <nav aria-labelledby="mkt-foot-modules" className="mkt-foot-modules-col">
            <h2 id="mkt-foot-modules" className="mkt-foot-head">{t("marketing.footer.modules")}</h2>
            <ul className="mkt-foot-modules">
              {MODULE_IDS.map((id) => (
                <li key={id}><Link href={moduleHref(id)}>{t(`marketing.nav.modules.${id}`)}</Link></li>
              ))}
            </ul>
          </nav>

          {platform && (
            <nav aria-labelledby="mkt-foot-policies">
              <h2 id="mkt-foot-policies" className="mkt-foot-head">{t("marketing.footer.policies")}</h2>
              <ul>
                {LEGAL_PAGES.map((item) => (
                  <li key={item.id}><Link href={item.href}>{t(`legal.${item.id}.title`)}</Link></li>
                ))}
              </ul>
            </nav>
          )}

          {hasContact && (
            <div className={platform ? "mkt-foot-business-col" : undefined}>
              <h2 className="mkt-foot-head">{t(platform ? "marketing.business.address_label" : "marketing.footer.contact")}</h2>
              <address className="mkt-foot-contact">
                {platform && (
                  <p className="mkt-foot-owner">
                    <a href={BUSINESS.ownerUrl} target="_blank" rel="noopener noreferrer">{BUSINESS.owner}</a>
                  </p>
                )}
                {address && <p>{address}</p>}
                {phone && (
                  <p>
                    {platform && <span>{t("marketing.business.phone_label")}: </span>}
                    <a href={`tel:${phone.replace(/\s+/g, "")}`}>{phone}</a>
                  </p>
                )}
                {company.email && <a href={`mailto:${company.email}`}>{company.email}</a>}
                {platform && (
                  <p>
                    <span>{t("marketing.business.license_label")}: </span>
                    {BUSINESS.tradeLicense}
                  </p>
                )}
              </address>
            </div>
          )}
        </div>

        <div className="mkt-foot-bottom">
          <p>{t("marketing.footer.copyright", { name, year: new Date().getFullYear() })}</p>
        </div>
      </div>
    </footer>
  );
}
