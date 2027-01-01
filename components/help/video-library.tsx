"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PlayCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import { HelpVideoCard, type HelpCardView } from "@/components/help/help-centre";
import { helpWidePageClass } from "@/components/help/help-video-page";
import { SupportHeading, SupportIcon } from "@/components/platform-support/support-ui";

/** The Videos page: every tutorial video this person can watch, as a wall of thumbnails. */
export function VideoLibrary({ cards, locale }: { cards: HelpCardView[]; locale: "en" | "bn" }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();

  // Titles and summaries come from the server in one language: fetch them again when it changes.
  useEffect(() => {
    if (i18n.language !== locale && (i18n.language === "en" || i18n.language === "bn")) router.refresh();
  }, [i18n.language, locale, router]);

  return (
    <div className={helpWidePageClass}>
      <SupportHeading title={t("help.videos_page.title")} subtitle={t("help.videos_page.subtitle", { count: cards.length })} icon={PlayCircle} />
      {cards.length === 0
        ? <Card className="flex flex-col items-center gap-3 p-8 text-center shadow-none">
          <SupportIcon icon={PlayCircle} />
          <p className="text-sm text-muted-foreground">{t("help.empty_videos")}</p>
        </Card>
        : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {cards.map((card) => <HelpVideoCard key={card.id} card={card} base="/videos" onDeleted={() => router.refresh()} />)}
        </div>}
    </div>
  );
}
