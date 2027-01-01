import { VideoLibrary } from "@/components/help/video-library";
import { loadHelpIndex } from "@/lib/help/pages";
import { t } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  return { title: t("help.videos_page.title") };
}

/** Every tutorial video, on a page of its own. The same videos as the Videos tab of Help. */
export default async function VideosPage({ searchParams }: { searchParams: Promise<{ category?: string | string[] }> }) {
  const page = await loadHelpIndex();
  if (!page) notFound();
  const { category } = await searchParams;
  return <VideoLibrary cards={page.cards.filter((card) => card.video_status === "configured")} locale={page.locale}
    category={typeof category === "string" ? category : null} />;
}
