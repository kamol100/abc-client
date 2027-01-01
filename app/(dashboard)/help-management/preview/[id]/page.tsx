import { notFound } from "next/navigation";
import { useFetch } from "@/app/actions";
import { HelpReader } from "@/components/help/help-reader";
import { renderHelpMarkdown, renderHelpSummary } from "@/lib/help/render";
import { helpHeadings } from "@/lib/help/headings";
import { helpHostedVideo, helpVideoEmbed } from "@/lib/help/video";
import { helpRequestLocale } from "@/lib/help/pages";
import { t } from "@/lib/i18n/server";
import { z } from "zod";

const previewSchema = z.object({
  id: z.string(), title: z.string(), summary: z.string(), body: z.string(),
  video: z.string().nullable(),
  video_file: z.boolean().optional(),
  video_poster: z.boolean().optional(),
  slugs: z.record(z.string()),
});

export default async function HelpPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const locale = await helpRequestLocale();
  const result = await useFetch({ url: `platform-help-admin/articles/${id}?locale=${locale}` });
  const parsed = previewSchema.safeParse(result?.data?.preview);
  if (!result?.success || !parsed.success) notFound();
  const preview = parsed.data;
  const embed = helpVideoEmbed(preview.video);
  const hosted = helpHostedVideo(preview.id, preview.video_file ? { poster: preview.video_poster === true } : null);
  const video = hosted ? { source: "hosted" as const, spoken_locale: null, ...hosted }
    : embed ? { source: "youtube" as const, spoken_locale: "en" as const, src: embed.src, poster: null } : null;
  return <HelpReader articleId={preview.id} title={preview.title || t("help.management.preview")}
    summaryHtml={renderHelpSummary(preview.summary, preview.id, new Map(Object.entries(preview.slugs)))} html={renderHelpMarkdown(preview.body, preview.id, new Map(Object.entries(preview.slugs)))} headings={helpHeadings(preview.body)}
    related={[]} video={video} featureHref={null} />;
}
