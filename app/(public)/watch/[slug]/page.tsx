import { getPublicVideo } from "@/lib/api/public-video";
import { t } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ slug: string }> };

/** Plain text for the share preview: the summary is written in a rich editor. */
function plain(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}

async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/* The title, text and picture Facebook, WhatsApp and the like show when the link is shared. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const video = await getPublicVideo(slug);
  if (!video) return { title: t("public_video.missing_title"), robots: { index: false } };
  const base = await origin();
  const description = plain(video.summary) || t("public_video.default_description");
  const files = `${base}/api/public/video/${video.slug}`;
  const image = video.video_file && video.video_poster
    ? `${files}/poster`
    : video.video ? `https://i.ytimg.com/vi/${video.video}/hqdefault.jpg` : undefined;
  return {
    title: video.title,
    description,
    alternates: { canonical: `${base}/watch/${video.slug}` },
    openGraph: {
      type: "video.other",
      url: `${base}/watch/${video.slug}`,
      title: video.title,
      description,
      images: image ? [{ url: image }] : undefined,
      videos: video.video_file ? [{ url: `${files}/video`, type: "video/mp4" }] : undefined,
    },
    twitter: { card: "summary_large_image", title: video.title, description, images: image ? [image] : undefined },
  };
}

export default async function PublicVideoPage({ params }: Props) {
  const { slug } = await params;
  const video = await getPublicVideo(slug);
  if (!video || (!video.video_file && !video.video)) notFound();
  const files = `/api/public/video/${video.slug}`;
  const summary = plain(video.summary);

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:py-12">
      <div className="overflow-hidden rounded-2xl bg-black shadow-lg">
        {video.video_file ? (
          <video
            className="mx-auto block max-h-[78svh] w-full"
            src={`${files}/video`}
            poster={video.video_poster ? `${files}/poster` : undefined}
            controls
            playsInline
            preload="metadata"
            aria-label={video.title}
          />
        ) : (
          <iframe
            className="block aspect-video w-full"
            src={`https://www.youtube-nocookie.com/embed/${video.video}?rel=0`}
            title={video.title}
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        )}
      </div>
      <div className="flex flex-col gap-3">
        <h1 className="text-2xl font-bold leading-snug sm:text-3xl">{video.title}</h1>
        {summary ? <p className="text-base leading-relaxed opacity-80">{summary}</p> : null}
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/demo-request" className="rounded-full bg-[#0b6fc2] px-6 py-3 text-base font-bold text-white hover:bg-[#095a9e]">
          {t("public_video.demo")}
        </Link>
        <Link href="/features" className="rounded-full border border-current px-6 py-3 text-base font-semibold opacity-80 hover:opacity-100">
          {t("public_video.features")}
        </Link>
      </div>
    </section>
  );
}
