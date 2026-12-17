"use client";

import { format } from "date-fns";
import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { copyTextToClipboard, formatMoney } from "@/lib/helper/helper";

export type ClientPaymentLink = {
    url: string;
    expires_at: string;
};

interface Props {
    client: { name?: string | null };
    clientUuid: string;
    /** What the client still owes over all unpaid bills. */
    dueAmount: number;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

/** How long the copy button shows its tick. */
const COPIED_MS = 2000;

/**
 * The client's payment link (clients.payment-link), to copy and send by WhatsApp or any other
 * messenger: the pay page the SMS `{{payment_link}}` opens. From the client list and the client view.
 */
export default function ClientPaymentLinkDialog({ client, clientUuid, dueAmount, open, onOpenChange }: Props) {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);

    const { data, isLoading, isError } = useApiQuery<ApiResponse<ClientPaymentLink>>({
        queryKey: ["client-payment-link", clientUuid],
        url: `clients/${encodeURIComponent(clientUuid)}/payment-link`,
        pagination: false,
        enabled: open && clientUuid !== "",
        // The same link comes back while it stays open: no need to ask again in this visit.
        staleTime: 5 * 60 * 1000,
    });
    const link = data?.data;

    useEffect(() => {
        if (!copied) return;
        const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
        return () => window.clearTimeout(timer);
    }, [copied]);

    const copy = async () => {
        if (!link?.url) return;
        if (await copyTextToClipboard(link.url)) {
            setCopied(true);
            toast.success(t("client.payment_link.copied"));
        } else {
            toast.error(t("common.request_failed"));
        }
    };

    const expires = link?.expires_at ? new Date(link.expires_at) : null;

    return (
        <MyDialog
            size="md"
            title="client.payment_link.title"
            open={open}
            onOpenChange={onOpenChange}
        >
            <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                    {t("client.payment_link.help", { name: client.name ?? "" })}
                </p>

                <div className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2 text-sm">
                    <span className="text-muted-foreground">{t("client.payment_link.due")}</span>
                    <strong className="tabular-nums" data-testid="payment-link-due">
                        {formatMoney(dueAmount)}
                    </strong>
                </div>

                {/* One height for loading, the link and an error, so the dialog never jumps. */}
                <div className="flex min-h-11 items-center gap-2 rounded-md border px-3 py-1.5" data-testid="payment-link-box">
                    {isLoading ? (
                        <Skeleton className="h-5 flex-1" />
                    ) : isError || !link?.url ? (
                        <span className="flex-1 text-sm text-destructive">{t("client.payment_link.failed")}</span>
                    ) : (
                        <span className="flex-1 break-all font-mono text-sm" data-testid="payment-link-url">
                            {link.url}
                        </span>
                    )}
                    <MyButton
                        action="edit"
                        icon={false}
                        size="icon"
                        variant="ghost"
                        className="shrink-0"
                        disabled={!link?.url}
                        onClick={() => void copy()}
                        tooltip={copied ? "client.payment_link.copied" : "client.payment_link.copy"}
                        aria-label={t("client.payment_link.copy")}
                        data-testid="payment-link-copy"
                    >
                        {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
                    </MyButton>
                </div>

                <p className="min-h-4 text-xs text-muted-foreground">
                    {expires && !Number.isNaN(expires.getTime())
                        ? t("client.payment_link.open_until", { date: format(expires, "d MMM yyyy") })
                        : null}
                </p>
            </div>
        </MyDialog>
    );
}
