import { NoticeComposeScreen } from "@/components/notice-authoring/notice-screens";
import { t } from "@/lib/i18n/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: t("notice_authoring.create_title"),
};

export default function NoticeCreatePage() {
  return <NoticeComposeScreen scope="platform" />;
}
