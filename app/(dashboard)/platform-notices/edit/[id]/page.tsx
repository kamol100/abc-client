import { NoticeComposeScreen } from "@/components/notice-authoring/notice-screens";
import { t } from "@/lib/i18n/server";
import type { Metadata } from "next";

type Props = {
  params: Promise<{ id: string }>;
};

export const metadata: Metadata = {
  title: t("notice_authoring.edit_title"),
};

export default async function NoticeEditPage({ params }: Props) {
  const { id } = await params;
  return <NoticeComposeScreen scope="platform" id={id} />;
}
