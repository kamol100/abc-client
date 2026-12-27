"use client";

import MyButton from "@/components/my-button";
import { useLanguage } from "@/hooks/use-language";
import { NoticeCta } from "@/components/notices/notice-cta";
import { NoticeImage } from "@/components/notices/notice-image";
import { NoticeMark } from "@/components/notices/notice-mark";
import { isExternalUrl, localized } from "@/components/notices/notice-text";
import type { NoticeItem } from "@/components/notices/notice-types";
import { useNoticeFeed, type NoticeAction } from "@/components/notices/notice-feed-provider";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Pages that stay open while the dashboard is locked: the pay page and the notice's own link. */
export function isOpenWhileBlocked(pathname: string | null, block: NoticeItem): boolean {
  if (!pathname) return false;
  const open = ["/subscription"];
  if (block.cta && !isExternalUrl(block.cta.url)) open.push(block.cta.url.split(/[?#]/)[0] ?? "");

  return open.some((path) => path !== "" && (pathname === path || pathname.startsWith(`${path}/`)));
}

interface NoticeGateProps {
  block: NoticeItem | null;
  onAction: (action: NoticeAction, key: string) => void;
  children: ReactNode;
}

/**
 * The full page lock: while a notice locks the dashboard, every page except the pay page shows
 * the notice instead. The server still decides what an expired account may change.
 */
export function NoticeGate({ block, onAction, children }: NoticeGateProps) {
  const pathname = usePathname();
  if (!block || isOpenWhileBlocked(pathname, block)) return <>{children}</>;

  return <NoticeBlockPanel block={block} onAction={onAction} />;
}

/**
 * Draws its children only while the page is not locked. For what sits beside the page and could
 * still open over a locked one, such as a client view opened from the address.
 */
export function WhileUnlocked({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { block } = useNoticeFeed();
  if (block && !isOpenWhileBlocked(pathname, block)) return null;

  return <>{children}</>;
}

function NoticeBlockPanel({ block, onAction }: { block: NoticeItem; onAction: NoticeGateProps["onAction"] }) {
  const { language } = useLanguage();

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-10">
      <section
        role="alert"
        aria-labelledby="notice-block-title"
        data-testid="notice-block"
        className="flex w-full max-w-lg flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground shadow-sm"
      >
        <div className="flex items-center gap-3">
          <NoticeMark severity={block.severity} className="size-10" />
          <h1 id="notice-block-title" className="text-lg font-semibold leading-snug">
            {localized(block.title, language)}
          </h1>
        </div>
        <NoticeImage src={block.image} alt={localized(block.title, language)} />
        <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">{localized(block.body, language)}</p>
        <div className="flex flex-wrap justify-end gap-2">
          {block.needs_ack ? (
            <MyButton
              icon={false}
              variant="outline"
              size="default"
              title="notices.actions.acknowledge"
              onClick={() => onAction("acknowledge", block.key)}
            />
          ) : null}
          {block.cta ? <NoticeCta cta={block.cta} variant="default" size="default" /> : null}
        </div>
      </section>
    </div>
  );
}
