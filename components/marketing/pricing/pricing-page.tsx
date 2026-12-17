"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PricingTableRow, PublicPlan } from "@/lib/api/public-plans";
import { formatBdt, highestTax, isPopularPlan, rowLabel, slabRange } from "@/components/marketing/pricing/pricing-plans";
import "@/components/marketing/pricing/pricing.css";
import Hl from "@/components/marketing/hl";

function PlanCard({ plan, rows }: { plan: PublicPlan; rows: PricingTableRow[] }) {
  const { t, i18n } = useTranslation();
  const ticked = rows.filter((row) => row.plan_ids.includes(plan.id));
  const [picked, setPicked] = useState(0);
  const popular = isPopularPlan(plan);
  const slab = plan.slabs[Math.min(picked, plan.slabs.length - 1)];
  const headId = `mkt-plan-${plan.id}`;

  return (
    <article className={cn("mkt-plan", popular && "mkt-plan--popular")} aria-labelledby={headId}>
      {popular && <p className="mkt-plan__flag">{t("pricing_page.popular")}</p>}
      <div className="mkt-plan__head">
        <h2 id={headId} className="mkt-plan__name">{plan.name}</h2>
        <p className="mkt-plan__price" aria-live="polite">
          {slab?.monthly_price != null ? formatBdt(slab.monthly_price) : t("pricing_page.contact_price")}
        </p>
        <p className="mkt-plan__per">
          {slab ? t("pricing_page.per_month_for", { range: slabRange(slab) }) : " "}
        </p>
      </div>

      <fieldset className="mkt-plan__ranges">
        <legend className="mkt-plan__legend">{t("pricing_page.choose_range")}</legend>
        {plan.slabs.map((s, i) => {
          const id = `${headId}-r${i}`;
          return (
            <span key={id} className="mkt-plan__option">
              <input type="radio" name={headId} id={id} checked={i === picked} onChange={() => setPicked(i)} />
              <label htmlFor={id}>
                <span className="mkt-plan__dot" aria-hidden="true" />
                <span className="mkt-plan__range">{t("pricing_page.range_clients", { range: slabRange(s) })}</span>
                <span className="mkt-plan__amount">
                  {s.monthly_price != null ? formatBdt(s.monthly_price) : t("pricing_page.ask")}
                  {s.monthly_price != null && <span className="mkt-plan__unit"> {t("pricing_page.per_month_short")}</span>}
                </span>
              </label>
            </span>
          );
        })}
      </fieldset>

      <div className="mkt-plan__actions">
        <details className="mkt-plan__features">
          <summary className="mkt-plan__more">{t("pricing_page.software_features")}</summary>
          {ticked.length > 0 ? (
            <ul>
              {ticked.map((row) => (
                <li key={row.id}>
                  <Check className="mkt-plan__check" strokeWidth={2} aria-hidden="true" />
                  <span>
                    {rowLabel(row, i18n.language)}
                    {row.group === "addon" && <span className="mkt-plan__tag"> · {t("pricing_page.addon_tag")}</span>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mkt-plan__none">{t("pricing_page.no_features")}</p>
          )}
        </details>
        <Link href="/demo-request" className="mkt-btn">
          {t("pricing_page.order_now")}
        </Link>
      </div>
    </article>
  );
}

function CompareTable({ plans, rows }: { plans: PublicPlan[]; rows: PricingTableRow[] }) {
  const { t, i18n } = useTranslation();
  const groups = (["feature", "addon"] as const)
    .map((group) => ({ group, rows: rows.filter((row) => row.group === group) }))
    .filter((entry) => entry.rows.length > 0);

  return (
    <section className="mkt-section mkt-price-compare" aria-labelledby="mkt-price-compare-title">
      <div className="mkt-container">
        <span className="mkt-label">{t("pricing_page.compare_label")}</span>
        <h2 id="mkt-price-compare-title" className="mkt-price-h2">
          <Hl k="pricing_page.compare_title" />
        </h2>
        <div className="mkt-price-scroll">
          <table className="mkt-price-table">
            <thead>
              <tr>
                <th scope="col">{t("pricing_page.table.feature_column")}</th>
                {plans.map((plan) => (
                  <th key={plan.id} scope="col" className={cn(isPopularPlan(plan) && "is-hl")}>{plan.name}</th>
                ))}
              </tr>
            </thead>
            {groups.map(({ group, rows: groupRows }) => (
              <tbody key={group}>
                {group === "addon" && (
                  <tr className="mkt-price-table__group">
                    <th scope="colgroup" colSpan={plans.length + 1}>{t("pricing_page.table.addons")}</th>
                  </tr>
                )}
                {groupRows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{rowLabel(row, i18n.language)}</th>
                    {plans.map((plan) => {
                      const on = row.plan_ids.includes(plan.id);
                      const Icon = on ? Check : X;
                      return (
                        <td key={plan.id} className={cn(isPopularPlan(plan) && "is-hl")}>
                          <Icon className={cn("mkt-price-mark", !on && "mkt-price-mark--no")} strokeWidth={on ? 1.75 : 1.5} aria-hidden="true" />
                          <span className="visually-hidden">{t(on ? "pricing_page.cell.yes" : "pricing_page.cell.no")}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </div>
    </section>
  );
}

export default function PricingPage({ plans, rows }: { plans: PublicPlan[]; rows: PricingTableRow[] }) {
  const { t } = useTranslation();
  const tax = highestTax(plans);

  return (
    <div className="mkt-page">
      <section className="mkt-section mkt-section--alt mkt-price-top" aria-labelledby="mkt-price-title">
        <div className="mkt-container">
          <span className="mkt-label">{t("pricing_page.hero.label")}</span>
          <h1 id="mkt-price-title"><Hl k="pricing_page.hero.title" /></h1>
          <p className="mkt-price-copy">{t("pricing_page.hero.subtitle")}</p>

          {plans.length > 0 ? (
            <>
              <div className="mkt-plans">
                {plans.map((plan) => (
                  <PlanCard key={plan.id} plan={plan} rows={rows} />
                ))}
              </div>
              <ul className="mkt-price-notes">
                {tax > 0 && <li>{t("pricing_page.note_tax", { percent: tax })}</li>}
                <li>{t("pricing_page.note_next_range")}</li>
                <li>{t("pricing_page.note_custom")}</li>
              </ul>
            </>
          ) : (
            <div className="mkt-plans-empty">
              <p>{t("pricing_page.empty")}</p>
              <Link href="/demo-request" className="mkt-btn">
                {t("pricing_page.order_now")}
              </Link>
            </div>
          )}
        </div>
      </section>
      {plans.length > 0 && rows.length > 0 && <CompareTable plans={plans} rows={rows} />}
    </div>
  );
}
