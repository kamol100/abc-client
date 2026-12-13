import { NoticeInbox } from "@/components/notices/notice-inbox";
import { t } from "@/lib/i18n/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: t("notices.inbox.title"),
};

export default function NoticeBoardPage() {
  return <NoticeInbox />;
}
