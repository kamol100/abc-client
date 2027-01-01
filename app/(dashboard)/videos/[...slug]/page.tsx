import { HelpReader } from "@/components/help/help-reader";
import { loadHelpArticle } from "@/lib/help/pages";
import { t } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({ params }: { params: Promise<{ slug: string[] }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = await loadHelpArticle(slug.join("/"));
  return { title: article?.video ? article.title : t("help.videos_page.title") };
}

/** One video from the Videos page: the watch page, with its links staying under Videos. */
export default async function VideoPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const article = await loadHelpArticle(slug.join("/"));
  if (!article || !article.video) notFound();
  return (
    <HelpReader
      articleId={article.id}
      title={article.title}
      summaryHtml={article.summary_html}
      html={article.html}
      headings={article.headings}
      related={article.related}
      video={article.video}
      videoNav={article.video_neighbours}
      videoList={article.video_list}
      playlist={article.video_playlist}
      kind="video"
      base="/videos"
      publicPath={article.public ? `/watch/${article.slug}` : null}
      featureHref={article.feature_href}
    />
  );
}
