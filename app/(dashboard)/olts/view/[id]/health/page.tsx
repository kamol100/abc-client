import { Metadata } from "next";
import OltHealthView from "@/components/olt/health/olt-health";
import { t } from "@/lib/i18n/server";

type Props = {
    params: Promise<{ id: string }>;
};

export const metadata: Metadata = {
    title: t("olt.health_title"),
};

export default async function OltHealthPage({ params }: Props) {
    const { id } = await params;
    return <OltHealthView oltId={id} />;
}
