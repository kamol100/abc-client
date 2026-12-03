import { Metadata } from "next";
import { t } from "@/lib/i18n/server";
import ResellerPackageView from "@/components/reseller-packages/reseller-package-view";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function ResellerPackageViewPage({ params }: Props) {
  const { id } = await params;
  return <ResellerPackageView packageId={id} />;
}

export const metadata: Metadata = {
  title: t("package.view_title"),
};
