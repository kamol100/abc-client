import "server-only";
import { helpSummaryText } from "@/lib/help/render";
import { helpTopicFor } from "@/lib/help/topics";
import { cache } from "react";
import { cookies } from "next/headers";
import type { HelpLocale } from "@/content/help/catalog";
import { canReadHelpArticle } from "@/lib/help/authorization";
import { loadDatabaseHelp } from "@/lib/help/database-library";
import { indexHelpArticles } from "@/lib/help/catalog";
import { loadHelpDocument } from "@/lib/help/content";
import { helpArticleView, videoCard, type HelpArticleView, type HelpCard } from "@/lib/help/http";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/;

export async function helpRequestLocale(): Promise<HelpLocale> {
  const jar = await cookies();
  return jar.get("lang")?.value === "bn" ? "bn" : "en";
}

export interface HelpIndexPage {
  locale: HelpLocale;
  cards: HelpCard[];
}

export const loadHelpIndex = cache(async (): Promise<HelpIndexPage | null> => {
  const locale = await helpRequestLocale();
  const { actor, library } = await loadDatabaseHelp(locale);
  if (actor.principal !== "staff") return null;
  const cards = library.articles.flatMap((article) => {
    if (!canReadHelpArticle(actor, article, { allowDrafts: library.allowDrafts })) return [];
    const document = loadHelpDocument(library, article, locale);
    if (!document) return [];
    return [{
      id: article.id,
      topic: helpTopicFor(article),
      topic_label: article.category?.label,
      category: article.category?.key,
      slug: article.slug,
      kind: article.kind,
      title: document.title,
      summary: helpSummaryText(document.summary),
      ...videoCard(article, document.locale),
    }];
  });
  return { locale, cards };
});

export const loadHelpArticle = cache(async (slug: string): Promise<HelpArticleView | null> => {
  if (!SLUG.test(slug)) return null;
  const locale = await helpRequestLocale();
  const { actor, library } = await loadDatabaseHelp(locale);
  if (actor.principal !== "staff") return null;
  const article = indexHelpArticles(library.articles).bySlug.get(slug);
  if (!article || !canReadHelpArticle(actor, article, { allowDrafts: library.allowDrafts })) return null;
  return helpArticleView(library, actor, article, locale);
});
