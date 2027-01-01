"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ListVideo, PlayCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import MyButton from "@/components/my-button";
import { HelpVideoCard, type HelpCardView } from "@/components/help/help-centre";
import { helpWidePageClass } from "@/components/help/help-video-page";
import { SupportHeading, SupportIcon } from "@/components/platform-support/support-ui";
import { cn } from "@/lib/utils";

interface VideoCategory {
  key: string;
  label: string;
  cards: HelpCardView[];
}

/** The videos grouped by the help category they are filed under, in the order the videos come in. */
export function videoCategories(cards: HelpCardView[], fallback: string): VideoCategory[] {
  const groups = new Map<string, VideoCategory>();
  for (const card of cards) {
    const key = card.category ?? "";
    const group = groups.get(key) ?? { key, label: card.topic_label || fallback, cards: [] };
    group.cards.push(card);
    groups.set(key, group);
  }
  return [...groups.values()];
}

const gridClass = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5";

/**
 * The Videos page: every tutorial video this person can watch. The categories are listed on top;
 * picking one shows only its videos. With none picked, each category is a playlist of its own.
 */
export function VideoLibrary({ cards, locale, category = null }: {
  cards: HelpCardView[]; locale: "en" | "bn";
  /** The category the address asks for (?category=...). */
  category?: string | null;
}) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const categories = useMemo(() => videoCategories(cards, t("help.videos_page.other")), [cards, t]);
  const [picked, setPicked] = useState<string | null>(category);
  const active = categories.some((item) => item.key === picked) ? picked : null;
  const shown = active === null ? categories : categories.filter((item) => item.key === active);

  // Titles and summaries come from the server in one language: fetch them again when it changes.
  useEffect(() => {
    if (i18n.language !== locale && (i18n.language === "en" || i18n.language === "bn")) router.refresh();
  }, [i18n.language, locale, router]);

  const pick = (key: string | null) => {
    setPicked(key);
    // Kept in the address, so Back from a video and a copied address return to the same category.
    window.history.replaceState(null, "", key === null ? "/videos" : `/videos?category=${encodeURIComponent(key)}`);
  };

  const chip = (key: string | null, label: string, count: number) => (
    <MyButton key={key ?? "__all"} type="button" variant={active === key ? "default" : "outline"} aria-pressed={active === key}
      className="h-9 shrink-0 rounded-full px-4" onClick={() => pick(key)}>
      {label}<span className={cn("text-xs", active === key ? "opacity-80" : "text-muted-foreground")}>{count}</span>
    </MyButton>
  );

  return (
    <div className={helpWidePageClass}>
      <SupportHeading title={t("help.videos_page.title")} subtitle={t("help.videos_page.subtitle", { count: cards.length })} icon={PlayCircle} />
      {cards.length === 0
        ? <Card className="flex flex-col items-center gap-3 p-8 text-center shadow-none">
          <SupportIcon icon={PlayCircle} />
          <p className="text-sm text-muted-foreground">{t("help.empty_videos")}</p>
        </Card>
        : <>
          <div role="group" aria-label={t("help.videos_page.categories")} className="flex gap-2 overflow-x-auto pb-1">
            {chip(null, t("help.videos_page.all"), cards.length)}
            {categories.map((item) => chip(item.key, item.label, item.cards.length))}
          </div>
          {shown.map((item) => (
            <section key={item.key} aria-label={item.label} className="space-y-3">
              <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold">
                <ListVideo aria-hidden className="size-5 text-muted-foreground" />
                {item.label}
                <span className="text-sm font-normal text-muted-foreground">{t("help.videos_page.subtitle", { count: item.cards.length })}</span>
              </h2>
              <div className={gridClass}>
                {item.cards.map((card) => <HelpVideoCard key={card.id} card={card} base="/videos" onDeleted={() => router.refresh()} />)}
              </div>
            </section>
          ))}
        </>}
    </div>
  );
}
