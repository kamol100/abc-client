"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Globe, Link2, PlayCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import { DeleteModal } from "@/components/delete-modal";
import MyButton from "@/components/my-button";
import { safeHostedHelpVideo } from "@/components/help/video-src";
import { usePermissions } from "@/context/app-provider";
import { cn } from "@/lib/utils";

export interface HelpVideoListItem {
  slug: string;
  title: string;
  poster: string | null;
  current?: boolean;
}

/** The help list and the watch page use the full width of the screen; other support pages keep their centred column. */
export const helpWidePageClass = "flex w-full min-w-0 flex-col gap-5 pb-16 sm:gap-6 [&>*]:shrink-0";

/**
 * Copies a video's address, for sending it to someone who can sign in.
 * `path`: the video's page (default: the page being shown). `compact`: the icon alone, for a card.
 */
export function CopyVideoLink({ path, compact = false }: { path?: string; compact?: boolean }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const copy = async () => {
    const link = `${window.location.origin}${path ?? window.location.pathname}`;
    let done = false;
    try {
      // Browsers offer the clipboard only on https (and localhost).
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(link);
        done = true;
      }
    } catch {
      done = false;
    }
    if (!done) {
      // The older way, for a site served over plain http.
      const box = document.createElement("textarea");
      box.value = link;
      box.setAttribute("readonly", "");
      box.className = "fixed left-0 top-0 opacity-0";
      document.body.appendChild(box);
      box.select();
      try {
        done = document.execCommand("copy");
      } catch {
        done = false;
      }
      box.remove();
    }
    setCopied(done);
    if (timer.current) clearTimeout(timer.current);
    if (done) timer.current = setTimeout(() => setCopied(false), 2000);
  };
  const label = t(copied ? "help.video.link_copied" : "help.video.copy_link");
  const icon = copied ? <Check aria-hidden className="size-4" /> : <Link2 aria-hidden className="size-4" />;
  if (compact) {
    return (
      <MyButton type="button" variant="outline" size="icon" className="size-9 shrink-0" onClick={() => void copy()}
        aria-label={label} tooltip={copied ? "help.video.link_copied" : "help.video.copy_link"}>
        {icon}
      </MyButton>
    );
  }
  return (
    <MyButton type="button" variant="outline" onClick={() => void copy()} aria-live="polite">
      {icon}{label}
    </MyButton>
  );
}

/** Beside the player: the other videos as small thumbnails, the one playing marked. */
export function HelpVideoList({ videos, base = "/help", heading }: {
  videos: HelpVideoListItem[]; base?: "/help" | "/videos";
  /** A playlist's name (the category); without it the list is just "More videos". */
  heading?: string;
}) {
  const { t } = useTranslation();
  if (videos.length < 2) return null;
  const place = videos.findIndex((video) => video.current) + 1;
  return (
    <Card className="p-2 shadow-none">
      <h2 className="px-1 pb-2 pt-1 text-sm font-semibold">
        {heading ?? t("help.video.more")}
        {heading && place > 0 && <span className="ms-2 text-xs font-normal text-muted-foreground">{t("help.video.position", { place, total: videos.length })}</span>}
      </h2>
      <nav aria-label={t("help.video.more")} className="flex max-h-[70vh] flex-col gap-1 overflow-y-auto">
        {videos.map((video) => {
          const poster = safeHostedHelpVideo(video.poster, "poster");
          return (
            <Link key={video.slug} href={`${base}/${video.slug}`} aria-current={video.current ? "page" : undefined}
              className={cn("group flex min-w-0 items-start gap-2 rounded-md p-1.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                video.current && "bg-muted")}>
              <span className="relative block aspect-video w-28 shrink-0 overflow-hidden rounded bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element -- served by our own signed-in route */}
                {poster && <img src={poster} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />}
                {!poster && <span className="absolute inset-0 flex items-center justify-center"><PlayCircle aria-hidden className="size-5 text-muted-foreground" /></span>}
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-3 break-words text-xs font-medium leading-snug text-foreground">{video.title}</span>
                {video.current && <span className="mt-1 block text-xs font-semibold text-primary">{t("help.video.now_playing")}</span>}
              </span>
            </Link>
          );
        })}
      </nav>
    </Card>
  );
}

/** Under the player: the title, then the actions for this video. */
/** Marks a publicity video: its link opens for anyone. */
export function PublicVideoBadge({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <span title={t("help.video.public_hint")} className={cn("inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary", className)}>
      <Globe aria-hidden className="size-3" />{t("help.video.public")}
    </span>
  );
}

export function HelpVideoBar({ articleId, title, base = "/help", category, publicPath }: {
  articleId: string; title: string; base?: "/help" | "/videos";
  /** On the Videos page: the category this video is filed under, so Back returns to that category. */
  category?: string | null;
  /** A public video's open address: shown with a badge, and the one Copy link copies. */
  publicPath?: string | null;
}) {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const canDelete = hasPermission("platform-help-admin.articles.update");
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <h1 className="min-w-0 flex-1 basis-56 break-words text-lg font-semibold tracking-tight sm:text-xl">{title}{publicPath && <PublicVideoBadge className="ms-2 align-middle" />}</h1>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <MyButton url={base === "/videos" && category ? `/videos?category=${encodeURIComponent(category)}` : base} variant="outline"><ArrowLeft aria-hidden className="size-4" />{t("help.video.back")}</MyButton>
        <CopyVideoLink path={publicPath ?? undefined} />
        {canDelete && <DeleteModal api_url={`help-library/${articleId}`} confirmMessage="help.video.delete_confirm"
          message="help.video.deleted" redirectTo={base}>
          <MyButton type="button" action="delete" variant="outline" aria-label={t("help.video.delete")}>{t("common.delete")}</MyButton>
        </DeleteModal>}
      </div>
    </div>
  );
}
