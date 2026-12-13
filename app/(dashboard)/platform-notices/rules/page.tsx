import { NoticeRules } from "@/components/notice-authoring/notice-rules";
import { t } from "@/lib/i18n/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: t("notice_authoring.rules.title"),
};

export default function NoticeRulesPage() {
  return <NoticeRules />;
}
