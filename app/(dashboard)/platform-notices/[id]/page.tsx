import { NoticeReceiptsScreen } from "@/components/notice-authoring/notice-screens";
import { t } from "@/lib/i18n/server";
import type { Metadata } from "next";

type Props = {
  params: Promise<{ id: string }>;
};

export const metadata: Metadata = {
  title: t("notice_authoring.receipts.title"),
};

export default async function NoticeReceiptsPage({ params }: Props) {
  const { id } = await params;
  return <NoticeReceiptsScreen scope="platform" id={id} />;
}
