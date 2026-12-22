import HotspotPortalView from "@/components/hotspot-portal/hotspot-portal-view";
import type { HotspotPortalZone } from "@/components/hotspot-portal/hotspot-portal-type";
import { getPublicData } from "@/lib/api/api";
import { t } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";

type Props = {
    params: Promise<{ zone: string }>;
};

export const metadata: Metadata = {
    title: t("hotspot.portal.title"),
};

/** The zone, when it is set up and this is its own company's site. */
async function getZone(zone: string): Promise<HotspotPortalZone | null> {
    const requestHeaders = await headers();
    const host = (requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "").split(",")[0]?.trim().split(":")[0];
    if (!host) return null;

    try {
        const payload = (await getPublicData(
            `/public/hotspot/${encodeURIComponent(zone)}?host=${encodeURIComponent(host)}`,
            // Prices and the on/off switch must be the current ones.
            { cache: "no-store" },
        )) as { success?: boolean; data?: HotspotPortalZone };

        return payload?.success && payload.data ? payload.data : null;
    } catch {
        return null;
    }
}

export default async function HotspotPortalPage({ params }: Props) {
    const { zone } = await params;
    const data = await getZone(zone);

    if (!data) {
        return (
            <main className="theme-canvas mx-auto flex min-h-svh w-full max-w-md items-center px-4 py-8">
                <div className="w-full space-y-3 rounded-2xl border bg-card p-5 text-card-foreground shadow-sm">
                    <h1 className="text-lg font-semibold">{t("hotspot.portal.not_found.title")}</h1>
                    <p className="text-sm text-muted-foreground">{t("hotspot.portal.not_found.message")}</p>
                </div>
            </main>
        );
    }

    return (
        <Suspense fallback={<main className="theme-canvas min-h-svh" />}>
            <HotspotPortalView zone={data} />
        </Suspense>
    );
}
