"use client";

import type { DemoNotice } from "@/types/app";
import { FlaskConical } from "lucide-react";
import { useTranslation } from "react-i18next";

/**
 * A strip above every staff page of the demo tenant. It comes with the page's first data
 * (`/user-settings`), so it is there on the first paint and nothing moves when it shows.
 */
export function DemoBanner(_props: { demo: DemoNotice }) {
  const { t } = useTranslation();

  return (
    <div
      role="note"
      data-demo-banner
      className="flex shrink-0 items-start gap-2 border-b border-border bg-muted px-4 py-2 text-xs text-muted-foreground"
    >
      <FlaskConical className="mt-0.5 size-3.5 shrink-0 text-foreground" aria-hidden />
      <p className="min-w-0">
        <span className="font-semibold text-foreground">{t("demo.banner.title")}</span>{" "}
        {t("demo.banner.sms")} {t("demo.banner.limits")}
      </p>
    </div>
  );
}
