"use client";

import { FC, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Copy, Phone } from "lucide-react";
import { toast } from "react-toastify";
import MyButton from "@/components/my-button";
import TruncatedText from "@/components/truncated-text";
import {
    ClientInfoCard,
    ClientInfoEmpty,
    ClientInfoRow,
    ClientInfoValuePlaceholder,
} from "@/components/clients/client-info-card";
import ClientCopyPhoneButton from "@/components/clients/client-copy-phone-button";
import ClientSmsStatus from "@/components/clients/client-sms-status";
import ClientWhatsAppLink from "@/components/clients/client-whatsapp-link";
import { ClientRow, getClientId } from "@/components/clients/client-type";
import ClientRouterInfo, { ClientConnectionStatus } from "@/components/clients/client-router-info";
import { formatDateTime } from "@/components/monitoring/monitoring-format";
import { formatMoney } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

/** Client detail row shape with API passthrough fields (wallet, package price, etc.). */
type ClientDetail = ClientRow & {
    pppoe_password?: string | null;
    wallet?: { balance?: number } | null;
    package?: {
        name?: string;
        price?: number | string | null;
        bandwidth?: string | null;
        buying_price?: number | string | null;
    } | null;
    billing_type?: string | null;
    invoice_day?: string | null;
    /** The staff login that added the client; null when it was never recorded. */
    created_by?: { name?: string | null } | null;
    created_at?: string | null;
};

interface Props {
    /** Missing while the client is loading: the cards and their rows show, every value is a placeholder. */
    client?: ClientDetail;
    /** The client is a list row: fields only the detail returns show a placeholder, not "—" or 0. */
    summaryOnly?: boolean;
}

/** A text value: cut with a tooltip when too long, a dash when missing. */
/** "100 (Static IP)", "100" without a reason, nothing when the client has no extra charge. */
export const extraChargeText = (amount?: number | null, reason?: string | null): string | null => {
    if (!amount || amount <= 0) return null;
    const why = reason?.trim();
    return why ? `${amount} (${why})` : String(amount);
};

const text = (value?: string | null) =>
    value != null && String(value).trim() !== "" ? <TruncatedText text={String(value)} /> : <ClientInfoEmpty />;

const ClientBasicView: FC<Props> = ({ client, summaryOnly = false }) => {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);

    const textToCopy = [
        `Name: ${client?.name ?? ""}`,
        `Phone: ${client?.phone ?? ""}`,
        `Client ID: ${client?.pppoe_username ?? ""}`,
        `Password: ${client?.pppoe_password ?? ""}`,
        `Zone: ${client?.zone?.name ?? ""}`,
        `Address: ${client?.current_address ?? ""}`,
    ]
        .join("\n")
        .trim();

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(textToCopy);
            setCopied(true);
            toast.success(t("client.basic_view.copy_success"));
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error(t("common.request_failed"));
        }
    };

    const loading = !client;
    /** A field the list row has too. */
    const value = (content: React.ReactNode) => (loading ? <ClientInfoValuePlaceholder /> : content);
    /** A field only the detail returns. */
    const detailValue = (content: React.ReactNode) =>
        loading || summaryOnly ? <ClientInfoValuePlaceholder /> : content;

    const balance = client?.wallet?.balance ?? 0;
    const createdBy = client?.created_by?.name?.trim() || null;
    const createdAt = client?.created_at ? formatDateTime(client.created_at) : null;
    const packagePrice = client?.package && "price" in client.package ? client.package.price : undefined;

    return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <ClientInfoCard
                data-client-info-card="basic"
                title={t("client.basic_view.basic_information")}
                action={
                    <MyButton
                        variant="outline"
                        size="sm"
                        icon={false}
                        className={cn("h-7 px-2 text-xs", copied && "text-primary")}
                        onClick={handleCopy}
                        disabled={loading || summaryOnly}
                        aria-label={t("client.basic_view.copy")}
                    >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{t("client.basic_view.copy")}</span>
                    </MyButton>
                }
            >
                <ClientInfoRow label={t("common.name")}>{value(text(client?.name))}</ClientInfoRow>
                <ClientInfoRow label={t("common.phone")}>
                    {loading ? (
                        <ClientInfoValuePlaceholder />
                    ) : client.phone ? (
                        <span className="flex min-w-0 items-center gap-2">
                            <a
                                href={`tel:${client.phone}`}
                                className="inline-flex min-w-0 items-center gap-1 text-primary hover:underline"
                            >
                                <Phone className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{client.phone}</span>
                            </a>
                            <ClientWhatsAppLink phone={client.phone} />
                            <ClientCopyPhoneButton phone={client.phone} />
                        </span>
                    ) : (
                        <ClientInfoEmpty />
                    )}
                </ClientInfoRow>
                <ClientInfoRow label={t("client.basic_view.username")}>{value(text(client?.pppoe_username))}</ClientInfoRow>
                <ClientInfoRow label={t("common.password")}>{detailValue(text(client?.pppoe_password))}</ClientInfoRow>
                <ClientInfoRow label={t("client.zone.label")}>{value(text(client?.zone?.name))}</ClientInfoRow>
                <ClientInfoRow label={t("client.basic_view.address")}>{value(text(client?.current_address))}</ClientInfoRow>
                <ClientInfoRow label={t("client.basic_view.created_by")}>
                    {detailValue(
                        createdBy || createdAt ? (
                            // One line: the name, then the date; cut at the end of the date, whole in a tooltip.
                            <TruncatedText text={[createdBy, createdAt].filter(Boolean).join(" ")}>
                                {createdBy}
                                {createdBy && createdAt && " "}
                                {createdAt && (
                                    <span className="font-normal tabular-nums text-muted-foreground">{createdAt}</span>
                                )}
                            </TruncatedText>
                        ) : (
                            <ClientInfoEmpty />
                        ),
                    )}
                </ClientInfoRow>
                <ClientInfoRow label={t("client.basic_view.balance")}>
                    {detailValue(
                        <span className="tabular-nums">
                            ৳{formatMoney(balance)}/- {t("client.basic_view.tk")}
                        </span>,
                    )}
                </ClientInfoRow>
                <ClientInfoRow label={t("client.note.label")}>
                    {/* The list row carries the note when there is one; only the detail can say there is none. */}
                    {client?.note?.trim() ? text(client.note) : detailValue(<ClientInfoEmpty />)}
                </ClientInfoRow>
            </ClientInfoCard>

            <ClientInfoCard data-client-info-card="billing" title={t("client.basic_view.billing_information")}>
                <ClientInfoRow label={t("client.package.label")}>{value(text(client?.package?.name))}</ClientInfoRow>
                <ClientInfoRow label={t("client.basic_view.price")}>
                    {value(
                        packagePrice != null ? (
                            <span className="tabular-nums">
                                ৳{formatMoney(packagePrice)}/- {t("client.basic_view.tk")}
                            </span>
                        ) : (
                            <ClientInfoEmpty />
                        ),
                    )}
                </ClientInfoRow>
                <ClientInfoRow label={t("client.basic_view.billing_deadline")}>
                    {value(text(client?.payment_deadline != null ? String(client.payment_deadline) : null))}
                </ClientInfoRow>
                <ClientInfoRow label={t("client.basic_view.billing_term")}>
                    {value(client?.billing_term ? t(`common.${client.billing_term}`) : t("common.monthly"))}
                </ClientInfoRow>
                <ClientInfoRow label={t("client.basic_view.invoice_date")}>
                    {detailValue(text(client?.invoice_day))}
                </ClientInfoRow>
                <ClientInfoRow label={t("client.basic_view.billing_type")}>{value(text(client?.billing_type))}</ClientInfoRow>
                <ClientInfoRow label={t("client.discount.label")}>
                    {detailValue(text(client?.discount != null ? String(client.discount) : null))}
                </ClientInfoRow>
                <ClientInfoRow label={t("client.extra_charge.label")}>
                    {detailValue(text(extraChargeText(client?.extra_charge, client?.charge_reason)))}
                </ClientInfoRow>
                <ClientInfoRow label={t("client.sms_status.label")}>
                    <ClientSmsStatus clientId={client ? getClientId(client) : undefined} />
                </ClientInfoRow>
            </ClientInfoCard>

            <ClientInfoCard
                data-client-info-card="server"
                title={t("client.basic_view.server_information")}
                action={<ClientConnectionStatus client={client} />}
            >
                <ClientRouterInfo client={client} />
            </ClientInfoCard>
        </div>
    );
};

export default ClientBasicView;
