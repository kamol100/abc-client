import type { Metadata } from "next";
import { HelpVideoStats } from "@/components/help/admin/video-stats";
import { t } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: t("help.stats.title"),
};

export default function HelpVideoStatsPage() {
  return <HelpVideoStats />;
}
