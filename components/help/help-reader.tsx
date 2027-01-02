"use client";

import { ArrowLeft, ArrowRight, BookOpen, List, MessageCircle, PlayCircle } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type SyntheticEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { HelpArticleMarker } from "@/components/platform-support/support-widget";
import { useLanguage } from "@/hooks/use-language";
import { cn } from "@/lib/utils";
import Card from "@/components/card";
import MyButton from "@/components/my-button";
import { HelpCardLink } from "@/components/help/help-card-link";
import { HelpVideoBar, HelpVideoList, helpWidePageClass, type HelpVideoListItem } from "@/components/help/help-video-page";
import { SupportIcon, supportPageClass } from "@/components/platform-support/support-ui";
import { usePermissions } from "@/context/app-provider";
import { safeHelpVideoSrc, safeHostedHelpVideo } from "@/components/help/video-src";
import { useHelpVideoWatch, useYouTubeWatch, withYouTubeMessages } from "@/components/help/help-video-watch";

interface HelpHeadingView {
  id: string;
  level: 2 | 3;
  text: string;
}

interface HelpRelatedView {
  id: string;
  slug: string;
  title: string;
  summary: string;
}

interface HelpVideoView {
  source: "youtube" | "hosted";
  spoken_locale: "en" | "bn" | null;
  src: string;
  poster: string | null;
}

export function HelpVideo({
  articleId,
  video,
  title,
}: {
  articleId: string;
  video: HelpVideoView | null;
  title: string;
}) {
  const { t } = useTranslation();
  const hosted = video?.source === "hosted";
  const safeSrc = hosted ? safeHostedHelpVideo(video?.src, "video") : safeHelpVideoSrc(video?.src);
  const src = safeSrc && !hosted ? withYouTubeMessages(safeSrc) : safeSrc;
  const [failed, setFailed] = useState(false);
  // Seconds played, for the platform's tutorial statistics.
  const watch = useHelpVideoWatch(articleId);
  const frame = useRef<HTMLIFrameElement>(null);
  useYouTubeWatch(frame, Boolean(src) && !hosted && !failed, watch.sample, watch.flush);
  if (!src || !video) return null;
  const onPlayer = (event: SyntheticEvent<HTMLVideoElement>) => {
    const player = event.currentTarget;
    watch.sample(player.currentTime, !player.paused && !player.ended, player.duration);
  };
  if (hosted) {
    return (
      <figure className="space-y-2">
        {!failed && (
          <video
            controls
            preload="auto"
            playsInline
            aria-label={title}
            src={src}
            poster={safeHostedHelpVideo(video.poster, "poster") ?? undefined}
            onError={() => setFailed(true)}
            onLoadedMetadata={onPlayer}
            onTimeUpdate={onPlayer}
            onPause={(event) => { onPlayer(event); watch.flush(); }}
            onEnded={(event) => { onPlayer(event); watch.flush(); }}
            className="aspect-video w-full rounded-md border border-border bg-black"
          />
        )}
        {failed && <p role="alert" className="text-sm text-foreground">{t("help.video.unavailable")}</p>}
      </figure>
    );
  }
  return (
    <figure className="space-y-2">
      {video.spoken_locale && <figcaption className="text-sm text-muted-foreground">
        {t(`help.video.spoken_${video.spoken_locale}`)}
      </figcaption>}
      {!failed && (
        <iframe
          ref={frame}
          title={title}
          src={src}
          loading="lazy"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          onError={() => setFailed(true)}
          className="aspect-video w-full rounded-md border border-border"
        />
      )}
      {failed && <p className="text-sm text-foreground">{t("help.video.unavailable")}</p>}
      <a href={src} className="text-sm text-foreground underline-offset-4 hover:underline" rel="noreferrer">
        {t("help.video.open")}
      </a>
    </figure>
  );
}

interface HelpVideoLinkView {
  slug: string;
  title: string;
  poster: string | null;
}

/** Under the player: the video before this one and the one that comes next, each with a small thumbnail. */
export function HelpVideoNeighbours({ previous, next, base = "/help" }: {
  previous: HelpVideoLinkView | null; next: HelpVideoLinkView | null; base?: "/help" | "/videos";
}) {
  const { t } = useTranslation();
  if (!previous && !next) return null;
  const item = (video: HelpVideoLinkView | null, side: "previous" | "next") => video ? (
    <Link href={`${base}/${video.slug}`} aria-label={`${t(`help.video.${side}`)}: ${video.title}`}
      className={cn("group flex min-w-0 items-center gap-3 rounded-lg border border-border bg-card p-2 transition-colors hover:border-primary/40 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        side === "next" && "flex-row-reverse text-end")}>
      <span className="relative block aspect-video w-24 shrink-0 overflow-hidden rounded-md bg-muted sm:w-28">
        {/* eslint-disable-next-line @next/next/no-img-element -- served by our own signed-in route */}
        {safeHostedHelpVideo(video.poster, "poster") && <img src={video.poster ?? undefined} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />}
        <span className="absolute inset-0 flex items-center justify-center bg-black/10 group-hover:bg-black/25">
          <PlayCircle aria-hidden className="size-6 text-background drop-shadow" />
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("flex items-center gap-1 text-xs font-medium text-muted-foreground", side === "next" && "justify-end")}>
          {side === "previous" && <ArrowLeft aria-hidden className="size-3.5" />}{t(`help.video.${side}`)}{side === "next" && <ArrowRight aria-hidden className="size-3.5" />}
        </span>
        <span className="mt-0.5 line-clamp-2 break-words text-sm font-semibold text-foreground">{video.title}</span>
      </span>
    </Link>
  ) : <span aria-hidden className="hidden sm:block" />;
  return (
    <nav aria-label={t("help.video.more")} className="grid gap-3 sm:grid-cols-2">
      {item(previous, "previous")}
      {item(next, "next")}
    </nav>
  );
}

export function HelpReader({
  articleId,
  title,
  summaryHtml,
  html,
  headings,
  related,
  video,
  videoNav,
  videoList,
  playlist,
  kind = "guide",
  base = "/help",
  publicPath,
  featureHref,
}: {
  articleId: string;
  title: string;
  summaryHtml: string;
  html: string;
  headings: HelpHeadingView[];
  related: HelpRelatedView[];
  video: HelpVideoView | null;
  videoNav?: { previous: HelpVideoLinkView | null; next: HelpVideoLinkView | null };
  videoList?: HelpVideoListItem[];
  /** On the Videos page: the videos of this one's category, shown in place of the list of all videos. */
  playlist?: {
    category: { key: string; label: string } | null;
    videos: HelpVideoListItem[];
    previous: HelpVideoLinkView | null;
    next: HelpVideoLinkView | null;
  };
  kind?: "guide" | "faq" | "video";
  /** The section the video was opened from; its links stay in that section. */
  base?: "/help" | "/videos";
  /** A public video's open address (/watch/…): Copy link then copies that one. */
  publicPath?: string | null;
  featureHref: string | null;
}) {
  const { t } = useTranslation();
  const { language, setLanguage } = useLanguage();
  const router = useRouter();
  const { hasPermission } = usePermissions();

  // A video article is a watch page: the player first, its title and actions under it, the other
  // videos beside it. No header card and no description.
  if (kind === "video" && video) {
    return (
      <div className={helpWidePageClass}>
        <HelpArticleMarker articleId={articleId} />
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,27%)]">
          <article className="min-w-0 space-y-3">
            <HelpVideo key={video.src} articleId={articleId} video={video} title={title} />
            <HelpVideoBar articleId={articleId} title={title} base={base} category={playlist?.category?.key} publicPath={publicPath} />
            {playlist
              ? <HelpVideoNeighbours previous={playlist.previous} next={playlist.next} base={base} />
              : videoNav && <HelpVideoNeighbours previous={videoNav.previous} next={videoNav.next} base={base} />}
          </article>
          <aside className="min-w-0">
            {playlist
              ? <HelpVideoList videos={playlist.videos} base={base} heading={playlist.category?.label} />
              : <HelpVideoList videos={videoList ?? []} base={base} />}
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className={supportPageClass}>
      <HelpArticleMarker articleId={articleId} />
      <nav aria-label={t("help.breadcrumb")}>
        <MyButton url="/help" variant="ghost" className="-ms-2 text-muted-foreground">
          <ArrowLeft className="size-4" aria-hidden />{t("help.open_centre")}
        </MyButton>
      </nav>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(12rem,24%)]">
        <article className="min-w-0">
          <Card className="overflow-hidden shadow-none">
            <header className="space-y-3 border-b border-border bg-muted/25 p-5 sm:p-8">
              <SupportIcon icon={BookOpen} />
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 basis-56">
                  <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
                  <div className="mt-2 max-w-prose break-words text-sm leading-relaxed text-muted-foreground [&_a]:underline [&_ol]:list-decimal [&_ol]:ps-5 [&_pre]:overflow-x-auto [&_ul]:list-disc [&_ul]:ps-5 [&>*+*]:mt-1"
                    dangerouslySetInnerHTML={{ __html: summaryHtml }} />
                </div>
                <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-background p-1" role="group" aria-label={t("help.language")}>
                  {(["en", "bn"] as const).map((item) => <MyButton key={item} type="button"
                    variant={language === item ? "secondary" : "ghost"} aria-pressed={language === item}
                    onClick={() => { setLanguage(item); router.refresh(); }}>
                    {t(item === "en" ? "help.language_en" : "help.language_bn")}
                  </MyButton>)}
                </div>
              </div>
            </header>
            <div className="space-y-5 p-5 sm:p-8">
              {headings.length > 0 && <details className="rounded-lg border border-border bg-muted/30 p-3 lg:hidden">
                <summary className="cursor-pointer text-sm font-semibold">{t("help.on_this_page")}</summary>
                <ArticleContents headings={headings} />
              </details>}
              <HelpVideo key={video?.src} articleId={articleId} video={video} title={title} />
              {video && videoNav && <HelpVideoNeighbours previous={videoNav.previous} next={videoNav.next} />}
              <div
                className="max-w-prose space-y-4 break-words text-sm leading-7 text-foreground [&_a]:text-primary [&_a]:underline [&_code]:break-all [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_h2]:scroll-mt-6 [&_h2]:mt-7 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:scroll-mt-6 [&_h3]:mt-5 [&_h3]:font-semibold [&_img]:max-w-full [&_img]:rounded-md [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:ps-5 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-muted [&_pre]:p-3 [&_ul]:list-disc [&_ul]:ps-5"
                dangerouslySetInnerHTML={{ __html: html }}
              />
              <footer className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                {featureHref && <MyButton url={featureHref} variant="outline">{t("help.back_to_feature")}<ArrowRight aria-hidden className="size-4" /></MyButton>}
                {hasPermission("platform-support.create") && <MyButton url="/platform-support?kind=chat&compose=chat" variant="ghost">
                  <MessageCircle aria-hidden className="size-4" />{t("platform_support.actions.chat")}
                </MyButton>}
              </footer>
            </div>
          </Card>
        </article>
        <aside className="min-w-0 space-y-4">
          {headings.length > 0 && <Card className="hidden p-4 shadow-none lg:block">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><List className="size-4 text-muted-foreground" aria-hidden />{t("help.on_this_page")}</h2>
            <ArticleContents headings={headings} />
          </Card>}
          {related.length > 0 && <Card className="divide-y divide-border p-1 shadow-none">
            <h2 className="px-3 py-3 text-sm font-semibold">{t("help.related")}</h2>
            {related.map((item) => <HelpCardLink key={item.id} card={{ ...item, kind: "guide" }} />)}
          </Card>}
        </aside>
      </div>
    </div>
  );
}

function ArticleContents({ headings }: { headings: HelpHeadingView[] }) {
  const { t } = useTranslation();
  return <nav aria-label={t("help.on_this_page")} className="mt-2 flex flex-col gap-1">
    {headings.map((heading) => <a key={heading.id} href={`#${heading.id}`}
      className={cn("rounded-md px-2 py-1.5 text-sm leading-snug text-muted-foreground hover:bg-muted hover:text-foreground",
        heading.level === 3 && "ms-3 border-s border-border")}>{heading.text}</a>)}
  </nav>;
}
