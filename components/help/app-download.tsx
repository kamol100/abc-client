"use client";

import { Download, Smartphone } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { cn } from "@/lib/utils";

/** `GET /app-update`: the newest build published with `php artisan app-release:publish`. */
export interface AppUpdateInfo {
    latest: {
        build: number;
        version: string;
        url: string;
        size?: number | null;
        published_at?: string | null;
    } | null;
}

/** "12.4 MB" from a size in bytes; null when unknown. */
export function apkSize(bytes: number | null | undefined): string | null {
    if (!bytes || bytes <= 0) return null;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * The help page's link to download the ISPtik staff app for Android: always
 * the newest published build. The row keeps its height while loading.
 */
export function AppDownload() {
    const { t } = useTranslation();
    const { data, isLoading } = useApiQuery<ApiResponse<AppUpdateInfo>>({
        queryKey: ["app-update", "admin", "download"],
        url: "app-update",
        // build 0: every published build is newer, so `latest` is the newest one.
        params: { app: "admin", build: 0 },
        pagination: false,
        staleTime: 5 * 60_000,
        retry: false,
    });
    const latest = data?.data?.latest ?? null;
    const size = apkSize(latest?.size);

    return (
        <Card className="flex min-h-16 flex-wrap items-center gap-3 bg-card p-4 shadow-none" data-testid="help-app-download">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Smartphone aria-hidden className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{t("help.app_download.title")}</p>
                {isLoading ? (
                    <Skeleton className="mt-1 h-4 w-40" />
                ) : (
                    <p className="text-xs text-muted-foreground">
                        {latest
                            ? [t("help.app_download.version", { version: latest.version, build: latest.build }), size].filter(Boolean).join(" · ")
                            : t("help.app_download.not_published")}
                    </p>
                )}
            </div>
            {latest && (
                <a href={latest.url} download className={cn(buttonVariants({ variant: "default" }), "shrink-0")}>
                    <Download aria-hidden className="size-4" />
                    {t("help.app_download.action")}
                </a>
            )}
        </Card>
    );
}
