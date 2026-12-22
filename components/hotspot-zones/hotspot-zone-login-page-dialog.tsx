"use client";

import { Check, Copy, Download } from "lucide-react";
import { FC, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { copyTextToClipboard } from "@/lib/helper/helper";
import type { HotspotZoneRow } from "@/components/hotspot-zones/hotspot-zone-type";

/** What a technician needs to point the zone's router at the login page. */
export type HotspotZoneLoginPage = {
    /** The zone's login page on the company's site. */
    portal_url: string;
    /** The login.html to put on the router. */
    html: string;
    /** The hosts the router lets through before login. */
    walled_garden: string[];
};

type Props = {
    zone: Pick<HotspotZoneRow, "id" | "name">;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

/** How long the copy button shows its tick. */
const COPIED_MS = 2000;

/** Saves the router's login page as a file, without a trip to the server. */
function downloadLoginPage(html: string): void {
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "login.html";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

/**
 * The zone's login page: its address, to try it and to share it, and the login.html that makes
 * the zone's router send every new device there.
 */
const HotspotZoneLoginPageDialog: FC<Props> = ({ zone, open, onOpenChange }) => {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);

    const { data, isLoading, isError } = useApiQuery<ApiResponse<HotspotZoneLoginPage>>({
        queryKey: ["hotspot-zones", "login-page", zone.id],
        url: `hotspot-zones/${encodeURIComponent(zone.id)}/login-page`,
        // The page is on the site the staff member is looking at: the company's own.
        params: { origin: typeof window === "undefined" ? "" : window.location.origin },
        pagination: false,
        enabled: open,
    });
    const page = data?.data;

    useEffect(() => {
        if (!copied) return;
        const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
        return () => window.clearTimeout(timer);
    }, [copied]);

    const copy = async () => {
        if (!page?.portal_url) return;
        if (await copyTextToClipboard(page.portal_url)) {
            setCopied(true);
            toast.success(t("hotspot.zone.login_page.copied"));
        } else {
            toast.error(t("common.request_failed"));
        }
    };

    return (
        <MyDialog size="md" title="hotspot.zone.login_page.title" titleValues={{ name: zone.name }} open={open} onOpenChange={onOpenChange}>
            <div className="space-y-4">
                <p className="text-sm text-muted-foreground">{t("hotspot.zone.login_page.help")}</p>

                {/* One height for loading, the address and an error, so the dialog never jumps. */}
                <div className="flex min-h-11 items-center gap-2 rounded-md border px-3 py-1.5" data-testid="login-page-box">
                    {isLoading ? (
                        <Skeleton className="h-5 flex-1" />
                    ) : isError || !page?.portal_url ? (
                        <span className="flex-1 text-sm text-destructive">{t("hotspot.zone.login_page.failed")}</span>
                    ) : (
                        <a href={page.portal_url} target="_blank" rel="noreferrer" className="flex-1 break-all font-mono text-sm" data-testid="login-page-url">
                            {page.portal_url}
                        </a>
                    )}
                    <MyButton
                        action="edit"
                        icon={false}
                        size="icon"
                        variant="ghost"
                        className="shrink-0"
                        disabled={!page?.portal_url}
                        onClick={() => void copy()}
                        tooltip={copied ? "hotspot.zone.login_page.copied" : "hotspot.zone.login_page.copy"}
                        aria-label={t("hotspot.zone.login_page.copy")}
                    >
                        {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
                    </MyButton>
                </div>

                <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-sm">
                    <p className="font-medium">{t("hotspot.zone.login_page.router.title")}</p>
                    <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
                        <li>{t("hotspot.zone.login_page.router.download")}</li>
                        <li>{t("hotspot.zone.login_page.router.upload")}</li>
                        <li>{t("hotspot.zone.login_page.router.try")}</li>
                    </ol>
                    <MyButton action="edit" icon={false} variant="outline" disabled={!page?.html} onClick={() => page?.html && downloadLoginPage(page.html)}>
                        <Download className="h-4 w-4" />
                        <span>{t("hotspot.zone.login_page.router.button")}</span>
                    </MyButton>
                </div>

                <div className="min-h-10 space-y-1 text-sm">
                    <p className="text-muted-foreground">{t("hotspot.zone.login_page.walled_garden")}</p>
                    <p className="break-all font-mono text-xs" data-testid="login-page-hosts">
                        {(page?.walled_garden ?? []).join(", ")}
                    </p>
                </div>
            </div>
        </MyDialog>
    );
};

export default HotspotZoneLoginPageDialog;
