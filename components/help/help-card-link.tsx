"use client";

import Link from "next/link";
import { ArrowRight, CircleHelp, FileText } from "lucide-react";
import type { HelpCardView } from "@/components/help/help-centre";

export function HelpCardLink({ card, onNavigate }: { card: Pick<HelpCardView, "slug" | "title" | "summary" | "kind">; onNavigate?: () => void }) {
  const Icon = card.kind === "faq" ? CircleHelp : FileText;
  return (
    <Link href={`/help/${card.slug}`} onClick={onNavigate}
      className="group flex min-w-0 items-start gap-3 rounded-md px-3 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-medium text-foreground">{card.title}</span>
        <span className="mt-0.5 line-clamp-2 break-words text-xs leading-relaxed text-muted-foreground">{card.summary}</span>
      </span>
      <ArrowRight aria-hidden className="mt-1 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
