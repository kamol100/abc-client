"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import PillTabs from "@/components/pill-tabs";

/** The sections of the guide, in reading order. Each has `title` and `points` under subscription.guide.sections. */
export const GUIDE_SECTIONS = [
  "plans",
  "slabs",
  "features",
  "addons",
  "free_addons",
  "bills",
  "payment",
  "expiry",
  "pricing",
  "resellers",
  "rollout",
] as const;

type GuideLanguage = "en" | "bn";

const LANGUAGES: readonly { value: GuideLanguage; label: string }[] = [
  { value: "en", label: "English" },
  { value: "bn", label: "বাংলা" },
];

/**
 * An information button for the platform's subscription pages: a dialog that explains, in plain
 * text, how subscriptions work. It opens in the app's language and can be read in the other one
 * without changing the app's language.
 */
export default function SubscriptionGuide() {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const appLanguage: GuideLanguage = i18n.language === "bn" ? "bn" : "en";
  // Null until the reader picks a language in the dialog: it then follows the app's language.
  const [picked, setPicked] = useState<GuideLanguage | null>(null);
  const language = picked ?? appLanguage;
  const text = i18n.getFixedT(language);

  return (
    <>
      <MyButton
        type="button"
        size="icon"
        variant="outline"
        className="h-9 w-9 shrink-0"
        tooltip="subscription.guide.button"
        aria-label={t("subscription.guide.button")}
        onClick={() => setOpen(true)}
      >
        <Info className="h-4 w-4" />
      </MyButton>
      <MyDialog
        open={open}
        onOpenChange={setOpen}
        size="3xl"
        title="subscription.guide.title"
        showFooter={false}
        headerAction={
          <PillTabs label={t("subscription.guide.language")} value={language} onChange={setPicked} items={LANGUAGES} />
        }
      >
        <div lang={language} className="space-y-5 text-sm leading-relaxed">
          <p className="text-muted-foreground">{text("subscription.guide.intro")}</p>
          {GUIDE_SECTIONS.map((section) => {
            const points = text(`subscription.guide.sections.${section}.points`, { returnObjects: true });

            return (
              <section key={section} className="space-y-1.5">
                <h3 className="text-base font-semibold">{text(`subscription.guide.sections.${section}.title`)}</h3>
                <ul className="list-disc space-y-1 pl-5">
                  {(Array.isArray(points) ? points : []).map((point, index) => (
                    <li key={index}>{String(point)}</li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </MyDialog>
    </>
  );
}
