"use client";

import { CSSProperties, FC, ReactNode, useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSettings } from "@/context/app-provider";
import { formatMoney, toNumber } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";
import { amountInWords } from "@/components/invoices/amount-in-words";
import {
    INVOICE_PRINT_FONTS,
    receiptColor,
    receiptContentPaddingX,
    receiptLineHeight,
    receiptLineScale,
    receiptLogoPx,
    receiptPaperWidthPx,
    type InvoicePrintDivider,
    type InvoicePrintSettings,
} from "@/components/invoices/invoice-print-config";
import {
    InvoiceDetail,
    isWalletRechargeInvoice,
    type InvoiceAdvancePayment,
    type InvoiceLine,
} from "@/components/invoices/invoice-type";

type InvoiceReceiptProps = {
    invoices: InvoiceDetail[];
    className?: string;
    printSettings?: InvoicePrintSettings;
    /**
     * The time to print on the receipt, when the caller sets it (the settings preview, tests).
     * Left out, the receipt prints when its newest payment was made, or now when it has none.
     */
    printedAt?: Date;
    /**
     * What the client still owes on each unpaid invoice that is not on this receipt.
     * Read only when the print settings include the invoice due.
     */
    otherDue?: number[];
};

type ReceiptItem = {
    key: string;
    description: string;
    quantity: number;
    unitPrice: number;
    amount: number;
};

const getSettingString = (
    source: Record<string, unknown>,
    keys: string[],
): string | null => {
    for (const key of keys) {
        const value = source[key];
        if (typeof value === "string" && value.trim().length > 0) {
            return value.trim();
        }
    }
    return null;
};

type Translate = (key: string) => string;

/** The receipt's own text: the company's line when it wrote one, else nothing. */
const ownText = (value: string | undefined): string | null => {
    const text = value?.trim() ?? "";
    return text.length > 0 ? text : null;
};

/**
 * The receipt's black rules in the chosen style. Solid is the receipt as it always was;
 * "none" drops the line (and its width) but keeps the space around it.
 */
const ruleClass = (side: "top" | "bottom", divider: InvoicePrintDivider) => {
    if (divider === "none") return "";
    return cn(
        side === "bottom" ? "border-b-[3px]" : "border-t-[3px]",
        divider === "dashed" ? "border-dashed" : "border-solid",
        "border-black",
    );
};

/** A size scaled from the base one, with the line height scaled alike. */
const scaledTextStyle = (
    fontSize: number,
    lineHeight: number,
    percent: number,
): CSSProperties | undefined => {
    if (percent === 100) return undefined;
    const size = Math.max(8, Math.round((fontSize * percent) / 100));
    return {
        fontSize: `${size}px`,
        lineHeight: `${Math.round((size * lineHeight) / fontSize)}px`,
    };
};

const withColor = (style: CSSProperties | undefined, color: string | null): CSSProperties | undefined =>
    color ? { ...style, color } : style;

const ReceiptPair = ({
    label,
    value,
    className,
    inkClassName = "text-black",
    style,
}: {
    label: string;
    value: string;
    className: string;
    inkClassName?: string;
    /** Size and colour, on the row and on both texts so the print keeps them. */
    style?: CSSProperties;
}) => (
    <div className={cn("flex items-start justify-between gap-[12px]", inkClassName, className)} style={style}>
        <span className="shrink-0" style={style}>{label}:</span>
        <span className="min-w-0 break-words text-right tabular-nums" style={style}>{value}</span>
    </div>
);

/** The company logo, drawn plain so the print can take a picture of it. */
const ReceiptLogo = ({ url, heightPx, left }: { url: string; heightPx: number; left: boolean }) => {
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    if (failedUrl === url) return null;
    return (
        <div className={cn("mb-[10px] flex", left ? "justify-start" : "justify-center")} data-receipt-logo>
            {/* A plain image: html2canvas must read it from the page for the thermal print
                (it fetches it again with CORS, so a logo host without CORS prints no logo). */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                src={url}
                alt=""
                className="block max-w-full object-contain"
                style={{ height: `${heightPx}px` }}
                onError={() => setFailedUrl(url)}
            />
        </div>
    );
};

const BASIC_FONT_RATIO = {
    address: 0.6,
    meta: 0.6,
    client: 0.8,
    contact: 0.64,
    label: 0.76,
    amount: 0.8,
    words: 0.68,
    thanks: 0.72,
    help: 0.6,
} as const;

const basicFontSize = (base: number, ratio: number) => Math.max(8, Math.round(base * ratio));

const basicTextStyle = (
    base: number,
    weight: number,
    ratio: number,
    regular = false,
    lineScale = 1,
    color: string | null = null,
): CSSProperties => {
    const size = ratio === 1 ? base : basicFontSize(base, ratio);
    const style: CSSProperties = {
        fontSize: `${size}px`,
        lineHeight: `${Math.round(size * 1.2 * lineScale)}px`,
        fontWeight: regular ? 400 : weight,
    };
    if (color) style.color = color;
    return style;
};

/**
 * When the newest payment on the receipt's invoices was made, or null when none of them
 * has a payment. The API sends it per invoice as last_payment_at.
 */
export const receiptPaidAt = (invoices: InvoiceDetail[]): Date | null => {
    let newest: Date | null = null;
    for (const invoice of invoices) {
        const value = invoice.last_payment_at;
        if (!value) continue;
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) continue;
        if (!newest || date > newest) newest = date;
    }
    return newest;
};

const formatBasicPrintedAt = (date: Date): string => {
    const month = date.toLocaleString("en-US", { month: "long" });
    const hours24 = date.getHours();
    const hours = hours24 % 12 || 12;
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const suffix = hours24 >= 12 ? "pm" : "am";
    return `${month}-${date.getDate()}, ${date.getFullYear()} ${hours}:${minutes}${suffix}`;
};

const clientContactLine = (invoice: InvoiceDetail): string => {
    const sidValue = invoice.client?.sid;
    const sid = sidValue == null ? "" : String(sidValue).trim();
    const phone = invoice.client?.phone?.trim() ?? "";
    if (sid && phone) return `${sid}@${phone}`;
    return sid || phone;
};

const BasicMoneyRow = ({
    label,
    value,
    labelStyle,
    valueStyle,
    inkClassName,
}: {
    label: string;
    value: string;
    labelStyle: CSSProperties;
    valueStyle: CSSProperties;
    inkClassName: string;
}) => (
    <div className={cn("flex items-baseline justify-between gap-3", inkClassName)}>
        <span className="min-w-0 break-words" style={labelStyle}>{label}</span>
        <span className="shrink-0 tabular-nums" style={valueStyle}>{value}</span>
    </div>
);

const BasicInvoiceReceipt = ({
    className,
    printSettings,
    t,
    rootStyle,
    rootData,
    widthClassName,
    inkClassName,
    accent,
    logo,
    companyName,
    companyAddress,
    companySupportPhone,
    stamp,
    clientNames,
    clientPppoeUsernames,
    clientContacts,
    totalBillLabel,
    totalBill,
    paidLabel,
    paid,
    totalDue,
    advanceInHand,
    previousAdvance,
    showAmountInWords,
    showThankYou,
    showSupport,
}: {
    className?: string;
    printSettings: InvoicePrintSettings;
    t: Translate;
    /** Font, colour and the like, shared with the advanced layout. */
    rootStyle: CSSProperties;
    rootData: Record<string, string | number>;
    widthClassName: string;
    inkClassName: string;
    accent: string | null;
    logo: ReactNode;
    companyName: string;
    companyAddress: string | null;
    companySupportPhone: string | null;
    stamp: string;
    clientNames: string[];
    clientPppoeUsernames: string[];
    clientContacts: string[];
    /** "Total bill", or "Total due" when the client's whole due is printed. Any discount is already off it. */
    totalBillLabel: string;
    totalBill: number;
    /** "Paid", with "(Advance)" when the payment came from the wallet. */
    paidLabel: string;
    /** The money received. The amount in words says the same. */
    paid: number;
    totalDue: number;
    /** What the client still holds in the wallet. The row shows only above 0. */
    advanceInHand: number;
    /** What the wallet held before this advance payment. The row shows only above 0. */
    previousAdvance: number;
    showAmountInWords: boolean;
    showThankYou: boolean;
    showSupport: boolean;
}) => {
    const fontSize = printSettings.font_size;
    const fontWeight = printSettings.font_weight;
    const paddingX = receiptContentPaddingX(printSettings.content_spacing);
    const lineScale = receiptLineScale(printSettings.line_spacing);
    // Company name, the money rows and the footer each scale from their usual size.
    const company = printSettings.size_company / 100;
    const money = printSettings.size_totals / 100;
    const foot = printSettings.size_footer / 100;
    const companyStyle = basicTextStyle(fontSize, fontWeight, company, false, lineScale, accent);
    const addressStyle = basicTextStyle(fontSize, fontWeight, BASIC_FONT_RATIO.address, true, lineScale);
    const metaStyle = basicTextStyle(fontSize, fontWeight, BASIC_FONT_RATIO.meta, true, lineScale);
    const clientStyle = basicTextStyle(fontSize, fontWeight, BASIC_FONT_RATIO.client, false, lineScale);
    const contactStyle = basicTextStyle(fontSize, fontWeight, BASIC_FONT_RATIO.contact, true, lineScale);
    const labelStyle = basicTextStyle(fontSize, fontWeight, BASIC_FONT_RATIO.label * money, true, lineScale);
    const amountStyle = basicTextStyle(fontSize, fontWeight, BASIC_FONT_RATIO.amount * money, false, lineScale);
    const dueLabelStyle = basicTextStyle(fontSize, fontWeight, BASIC_FONT_RATIO.label * money, true, lineScale, accent);
    const dueAmountStyle = basicTextStyle(fontSize, fontWeight, BASIC_FONT_RATIO.amount * money, false, lineScale, accent);
    const wordsStyle = basicTextStyle(fontSize, fontWeight, BASIC_FONT_RATIO.words * foot, true, lineScale);
    const thanksStyle = basicTextStyle(fontSize, fontWeight, BASIC_FONT_RATIO.thanks * foot, true, lineScale);
    const helpStyle = basicTextStyle(fontSize, fontWeight, BASIC_FONT_RATIO.help * foot, false, lineScale);
    const noteStyle = basicTextStyle(fontSize, fontWeight, BASIC_FONT_RATIO.help * foot, true, lineScale);
    const headerNote = ownText(printSettings.header_note);
    const footerNote = ownText(printSettings.footer_note);
    const thanksText = ownText(printSettings.thank_you_text) ?? t("invoice.receipt.thank_you");
    const headerAlign = printSettings.header_align === "left" ? "text-left" : "text-center";
    const divider = printSettings.divider;
    const showSupportLine = showSupport && Boolean(companySupportPhone);
    const showFooter = showAmountInWords || showThankYou || showSupportLine || footerNote !== null;

    return (
        <div
            className={cn(
                "invoice-receipt-root mx-auto box-border max-w-full overflow-visible bg-white p-1.5 text-black",
                widthClassName,
                paddingX === 0 && "[overflow-wrap:anywhere]",
                className,
            )}
            data-receipt-root
            data-receipt-variant="basic"
            data-receipt-font-size={fontSize}
            data-receipt-font-weight={fontWeight}
            data-receipt-padding-x={paddingX}
            {...rootData}
            style={{
                fontSize: `${fontSize}px`,
                fontWeight,
                lineHeight: `${receiptLineHeight(fontSize, printSettings.line_spacing)}px`,
                ...rootStyle,
            }}
        >
            <div
                className="border border-solid border-black/20 pb-[1.15em] pt-[0.9em]"
                data-receipt-frame
                style={{ paddingLeft: `${paddingX}px`, paddingRight: `${paddingX}px` }}
            >
                <div data-receipt-header>
                    <div className={cn(headerAlign, inkClassName)}>
                        {logo}
                        <h3 className="break-words" style={companyStyle}>{companyName}</h3>
                        {companyAddress && (
                            <p className="mt-[0.45em] break-words" style={addressStyle}>{companyAddress}</p>
                        )}
                        {headerNote && (
                            <p className="mt-[0.35em] break-words" style={addressStyle} data-receipt-header-note>
                                {headerNote}
                            </p>
                        )}
                        <p className="mt-[0.35em] break-words" style={metaStyle}>{stamp}</p>
                    </div>

                    <div className={cn("mt-[1.45em] text-center", inkClassName)}>
                        <p className="break-words" style={clientStyle}>
                            {clientNames.length > 0 ? clientNames.join(", ") : "—"}
                        </p>
                        {clientPppoeUsernames.map((username) => (
                            <p key={`pppoe-${username}`} className="mt-[0.35em] break-words" style={contactStyle}>{username}</p>
                        ))}
                    </div>
                </div>

                <div data-receipt-items-body />

                <div className={cn("mt-[1.7em] space-y-[0.42em]", inkClassName)} data-receipt-summary>
                    <BasicMoneyRow
                        label={totalBillLabel}
                        value={formatMoney(totalBill, 2)}
                        labelStyle={labelStyle}
                        valueStyle={amountStyle}
                        inkClassName={inkClassName}
                    />
                    {previousAdvance > 0 && (
                        <BasicMoneyRow
                            label={t("invoice.receipt.previous_advance")}
                            value={formatMoney(previousAdvance, 2)}
                            labelStyle={labelStyle}
                            valueStyle={amountStyle}
                            inkClassName={inkClassName}
                        />
                    )}
                    <BasicMoneyRow
                        label={paidLabel}
                        value={formatMoney(paid, 2)}
                        labelStyle={{ ...labelStyle, fontWeight: 700 }}
                        valueStyle={amountStyle}
                        inkClassName={inkClassName}
                    />
                    <div className="flex justify-end" aria-hidden>
                        <span
                            className={cn(
                                "block w-[5.5em]",
                                divider !== "none" && "border-b-2 border-black",
                                divider === "solid" && "border-solid",
                                divider === "dashed" && "border-dashed",
                            )}
                            style={accent && divider !== "none" ? { borderColor: accent } : undefined}
                            data-receipt-rule={divider}
                        />
                    </div>
                    <BasicMoneyRow
                        label={t("invoice.receipt.total_due")}
                        value={formatMoney(totalDue, 2)}
                        labelStyle={dueLabelStyle}
                        valueStyle={dueAmountStyle}
                        inkClassName={inkClassName}
                    />
                    {advanceInHand > 0 && (
                        <BasicMoneyRow
                            label={t("invoice.receipt.advance_in_hand")}
                            value={formatMoney(advanceInHand, 2)}
                            labelStyle={labelStyle}
                            valueStyle={amountStyle}
                            inkClassName={inkClassName}
                        />
                    )}
                    {showFooter && (
                        <div className="pt-[1.15em] text-center">
                            {showAmountInWords && (
                                <p className="break-words" style={wordsStyle}>
                                    {amountInWords(paid)} {t("invoice.receipt.taka")}.
                                </p>
                            )}
                            {showThankYou && (
                                <p
                                    className={cn("break-words", showAmountInWords && "mt-[1.05em]")}
                                    style={thanksStyle}
                                    data-receipt-thanks
                                >
                                    {thanksText}
                                </p>
                            )}
                            {showSupportLine && (
                                <p
                                    className={cn("break-words", (showThankYou || showAmountInWords) && "mt-[0.75em]")}
                                    style={helpStyle}
                                >
                                    {t("invoice.receipt.help")} - {companySupportPhone}
                                </p>
                            )}
                            {footerNote && (
                                <p
                                    className={cn(
                                        "break-words",
                                        (showThankYou || showAmountInWords || showSupportLine) && "mt-[0.6em]",
                                    )}
                                    style={noteStyle}
                                    data-receipt-footer-note
                                >
                                    {footerNote}
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

/**
 * The staff Advance Payment behind the bills on a receipt, when every bill on it was
 * cleared by one (the API sends `advance_payment`). A payment that cleared several
 * bills is counted once; two payments add up. null when any bill has none: the
 * receipt then prints the bills as usual.
 */
export const receiptAdvancePayment = (invoices: InvoiceDetail[]): InvoiceAdvancePayment | null => {
    if (invoices.length === 0) return null;
    const payments = new Map<string, InvoiceAdvancePayment>();
    for (const invoice of invoices) {
        const payment = invoice.advance_payment;
        if (!payment) return null;
        payments.set(`${payment.received}|${payment.invoices.join(",")}`, payment);
    }
    const sum: InvoiceAdvancePayment = {
        received: 0,
        previous_advance: 0,
        bill: 0,
        due: 0,
        advance_left: 0,
        invoices: [],
    };
    for (const payment of payments.values()) {
        sum.received += toNumber(payment.received);
        sum.previous_advance += toNumber(payment.previous_advance);
        sum.bill += toNumber(payment.bill);
        sum.due += toNumber(payment.due);
        sum.advance_left += toNumber(payment.advance_left);
        sum.invoices.push(...payment.invoices);
    }
    sum.invoices = Array.from(new Set(sum.invoices));
    return sum;
};

/**
 * The figures of one invoice as the receipt prints them. A receipt is about the newest
 * payment: what was still to pay before it, what was paid this time, and what is left.
 *
 * - previousPaid: everything paid before the newest payment. Already settled, so it
 *   is taken off the bill.
 * - currentBill: what was to pay before the newest payment.
 * - currentPaid: the newest payment.
 * - currentDiscount: the discount, counted with the first payment only. On later
 *   receipts it is already behind the client, inside previousPaid's bill.
 *
 * A bill that used the client's advance is saved with the advance taken off its
 * amounts (as a minus line). The advance is the first thing paid on such a bill.
 */
export const getInvoiceTotals = (invoice: InvoiceDetail) => {
    const advance = Math.max(toNumber(invoice.advance_amount), 0);
    const subTotal = toNumber(invoice.total_amount) + advance;
    const totalDiscount =
        toNumber(invoice.total_discount) ||
        toNumber(invoice.discount) + toNumber(invoice.line_total_discount);
    const totalAmount =
        toNumber(invoice.after_discount_amount) + advance || Math.max(subTotal - totalDiscount, 0);
    const cashPaid = toNumber(invoice.amount_paid);
    const amountPaid = cashPaid + advance;
    const amountDue =
        toNumber(invoice.amount_due) || Math.max(toNumber(totalAmount) - amountPaid, 0);

    // Without the newest payment from the API, everything paid counts as one payment.
    const lastPayment = invoice.last_payment_amount == null
        ? cashPaid
        : Math.min(Math.max(toNumber(invoice.last_payment_amount), 0), cashPaid);
    // No cash payment yet: the advance, if any, is what was paid.
    const currentPaid = lastPayment > 0 ? lastPayment : amountPaid;
    const previousPaid = Math.max(amountPaid - currentPaid, 0);
    const firstReceipt = previousPaid <= 0;
    // The part of this receipt's payment that came from the client's wallet.
    const currentAdvance = lastPayment > 0 ? 0 : advance;

    return {
        subTotal,
        totalDiscount,
        totalAmount,
        amountPaid,
        amountDue,
        previousPaid,
        currentBill: firstReceipt ? subTotal : Math.max(totalAmount - previousPaid, 0),
        currentPaid,
        currentAdvance,
        currentDiscount: firstReceipt ? totalDiscount : 0,
    };
};

const InvoiceReceipt: FC<InvoiceReceiptProps> = ({
    invoices,
    className,
    printSettings,
    printedAt,
    otherDue,
}) => {
    const { t: appT, i18n } = useTranslation();
    const { settings } = useSettings();
    const configured = printSettings != null;
    // A receipt in a fixed language uses that language's labels whatever the page shows.
    const receiptLanguage = configured ? printSettings.language : "auto";
    const fixedT = useMemo(
        () => (receiptLanguage !== "auto" && typeof i18n?.getFixedT === "function"
            ? i18n.getFixedT(receiptLanguage)
            : null),
        [i18n, receiptLanguage],
    );
    const t = useCallback<Translate>(
        (key) => (fixedT ? fixedT(key) : appT(key)),
        [appT, fixedT],
    );
    const safeInvoices = useMemo(
        () => invoices.filter((invoice): invoice is InvoiceDetail => Boolean(invoice)),
        [invoices],
    );
    // When the bill was paid, not when the receipt is printed; now only for an unpaid bill.
    const stampAt = useMemo(
        () => printedAt ?? receiptPaidAt(safeInvoices) ?? new Date(),
        [printedAt, safeInvoices],
    );
    const printedDateTimeText = useMemo(() => stampAt.toLocaleString(), [stampAt]);

    const companyName = getSettingString(settings, [
        "company",
    ]) ?? t("invoice.receipt.default_company");
    const companyAddress = getSettingString(settings, [
        "company_address",
        "address",
    ]);
    const companyPhone = getSettingString(settings, ["company_phone", "phone"]);
    const companySupportPhone = getSettingString(settings, ["support_phone"]);
    const companyLogo = getSettingString(settings, ["logo"]);

    const clientIds = useMemo(() => {
        const ids = safeInvoices
            .map((invoice) => invoice.client?.sid)
            .filter((sid): sid is number | string => sid !== null && sid !== undefined && String(sid).trim() !== "")
            .map((sid) => `#${sid}`);
        return Array.from(new Set(ids));
    }, [safeInvoices]);

    const clientNames = useMemo(() => {
        const names = safeInvoices
            .map((invoice) => invoice.client?.name?.trim())
            .filter((name): name is string => Boolean(name));
        return Array.from(new Set(names));
    }, [safeInvoices]);

    const clientPppoeUsernames = useMemo(() => {
        const usernames = safeInvoices
            .map((invoice) => invoice.client?.pppoe_username?.trim())
            .filter((username): username is string => Boolean(username));
        return Array.from(new Set(usernames));
    }, [safeInvoices]);

    const clientPhones = useMemo(() => {
        const phones = safeInvoices
            .map((invoice) => invoice.client?.phone?.trim())
            .filter((phone): phone is string => Boolean(phone));
        return Array.from(new Set(phones));
    }, [safeInvoices]);

    const clientContacts = useMemo(() => {
        const contacts = safeInvoices
            .map((invoice) => clientContactLine(invoice))
            .filter((contact) => contact.length > 0);
        return Array.from(new Set(contacts));
    }, [safeInvoices]);

    // A receipt for several linked connections names each bill's connection beside it.
    const severalClients = useMemo(
        () => new Set(safeInvoices.map((invoice) => String(invoice.client?.uuid ?? invoice.client?.id ?? ""))).size > 1,
        [safeInvoices],
    );

    const invoiceGroups = useMemo(
        () =>
            safeInvoices.map((invoice, invoiceIndex) => {
                const invoiceLabel =
                    invoice.trackID || (invoice.id ? `#${invoice.id}` : `#${invoiceIndex + 1}`);
                const clientName = invoice.client?.name?.trim();
                const itemLabel = severalClients && clientName ? `${invoiceLabel} (${clientName})` : invoiceLabel;
                // The minus line of the advance is not an item: the totals show it as paid.
                const hasAdvance = toNumber(invoice.advance_amount) > 0;
                const itemLines = (invoice.lines ?? []).filter(
                    (line: InvoiceLine) => !(hasAdvance && toNumber(line.total_amount) < 0),
                );
                const lines: ReceiptItem[] = itemLines.map((line: InvoiceLine, lineIndex: number) => {
                    const quantity = Math.max(1, toNumber(line.quantity || 1));
                    const unitPrice = toNumber(line.amount);
                    const amount =
                        toNumber(line.total_amount) ||
                        Math.max(unitPrice * quantity - toNumber(line.discount), 0);

                    return {
                        key: `${line.uuid ?? `${invoiceLabel}-${line.description}`}-${lineIndex}`,
                        description: line.description || "—",
                        quantity,
                        unitPrice,
                        amount,
                    };
                });

                return {
                    key: `${invoice.uuid ?? invoice.id ?? invoiceLabel}-${invoiceIndex}`,
                    invoiceLabel,
                    itemLabel,
                    lines,
                };
            }),
        [safeInvoices, severalClients],
    );

    // Bills cleared by a staff Advance Payment: the basic receipt prints that payment,
    // with every bill it cleared, as the client handed it over.
    const advancePayment = useMemo(() => receiptAdvancePayment(safeInvoices), [safeInvoices]);

    const basicStamp = useMemo(() => {
        const labels = (advancePayment && advancePayment.invoices.length > 0
            ? advancePayment.invoices
            : invoiceGroups.map((group) => group.invoiceLabel)
        ).filter((label) => label.length > 0);
        const invoiceLabel = labels.length > 0 ? labels.join(", ") : "—";
        return `${invoiceLabel} / ${formatBasicPrintedAt(stampAt)}`;
    }, [advancePayment, invoiceGroups, stampAt]);

    const totals = useMemo(() => {
        const sum = {
            subTotal: 0,
            totalDiscount: 0,
            totalAmount: 0,
            amountPaid: 0,
            amountDue: 0,
            previousPaid: 0,
            currentBill: 0,
            currentPaid: 0,
            currentAdvance: 0,
            currentDiscount: 0,
        };
        for (const invoice of safeInvoices) {
            const current = getInvoiceTotals(invoice);
            for (const key of Object.keys(sum) as Array<keyof typeof sum>) {
                sum[key] += current[key];
            }
        }
        return sum;
    }, [safeInvoices]);
    // The basic receipt's bill has the discount already off it, so the bill, what was
    // received and what is left add up. The amount in words is what was received.
    const billAfterDiscount = Math.max(totals.currentBill - totals.currentDiscount, 0);
    // Paid from the wallet: the paid rows say "(Advance)".
    const paidFromAdvance = totals.currentAdvance > 0;

    // What the clients on this receipt still hold as advance. One wallet per client,
    // so a client with several invoices here is counted once. A wallet recharge
    // receipt is the advance itself, so it does not print the advance in hand.
    const advanceInHand = useMemo(() => {
        const byClient = new Map<string, number>();
        safeInvoices.forEach((invoice, index) => {
            if (isWalletRechargeInvoice(invoice)) return;
            const client = invoice.client?.uuid ?? invoice.client?.id ?? `invoice-${index}`;
            byClient.set(String(client), Math.max(toNumber(invoice.wallet_balance), 0));
        });
        return Array.from(byClient.values()).reduce((sum, balance) => sum + balance, 0);
    }, [safeInvoices]);

    // The client's other unpaid invoices, printed only when the company turned that on
    // and there are any. Without them the receipt is the one it always was.
    const includeDue = configured && printSettings.include_invoice_due;
    const otherDueAmounts = useMemo(
        () => (includeDue ? (otherDue ?? []).map((amount) => toNumber(amount)).filter((amount) => amount > 0) : []),
        [includeDue, otherDue],
    );
    const otherDueTotal = otherDueAmounts.reduce((sum, amount) => sum + amount, 0);
    const showClientDue = otherDueAmounts.length > 0;
    // Basic layout: the first row becomes everything that was to pay before this
    // receipt's payment, the invoices on the receipt and the other unpaid ones.

    // Receipt design. Each value at its default leaves the receipt as it always printed.
    const divider = configured ? printSettings.divider : "solid";
    const accent = configured ? receiptColor(printSettings.accent_color) : null;
    const ink = configured ? receiptColor(printSettings.text_color) : null;
    // With a text colour the root carries it and the parts inherit it.
    const inkClassName = ink ? "" : "text-black";
    const ruleStyle = accent && divider !== "none" ? { borderColor: accent } : undefined;
    const headerAlign = configured && printSettings.header_align === "left" ? "text-left" : "text-center";
    const headerNote = configured ? ownText(printSettings.header_note) : null;
    const footerNote = configured ? ownText(printSettings.footer_note) : null;
    const thanksText = (configured ? ownText(printSettings.thank_you_text) : null) ?? t("invoice.receipt.thank_you");
    const paperWidthPx = receiptPaperWidthPx(configured ? printSettings.paper_width : 58);
    const widthClassName = paperWidthPx === 576 ? "w-[576px]" : "w-[384px]";
    const logo = configured && printSettings.show_logo && companyLogo ? (
        <ReceiptLogo
            url={companyLogo}
            heightPx={receiptLogoPx(printSettings.logo_size)}
            left={printSettings.header_align === "left"}
        />
    ) : null;
    const fontFamily = configured ? printSettings.font_family : "hind_siliguri";
    const designStyle: CSSProperties = {};
    if (fontFamily !== "hind_siliguri") {
        (designStyle as Record<string, string>)["--receipt-font"] = `var(${INVOICE_PRINT_FONTS[fontFamily].variable})`;
    }
    if (ink) designStyle.color = ink;
    const designData: Record<string, string | number> = configured
        ? {
            "data-receipt-paper-width": paperWidthPx,
            "data-receipt-line-height": receiptLineHeight(printSettings.font_size, printSettings.line_spacing),
            "data-receipt-font-family": fontFamily,
            "data-receipt-language": receiptLanguage,
            "data-receipt-divider": divider,
        }
        : {};

    const showCompanyName = configured ? printSettings.show_company_name : true;
    const showCompanyAddress = (configured ? printSettings.show_company_address : true) && Boolean(companyAddress);
    const showCompanyPhone = (configured ? printSettings.show_company_phone : true) && Boolean(companyPhone);
    const showCompanyBlock = showCompanyName || showCompanyAddress || showCompanyPhone || Boolean(logo) || headerNote !== null;
    const showClientId = (configured ? printSettings.show_client_id : true) && clientIds.length > 0;
    const showClientName = configured ? printSettings.show_client_name : true;
    const showPppoe = (configured ? printSettings.show_client_pppoe_id : true) && clientPppoeUsernames.length > 0;
    const showClientPhone = (configured ? printSettings.show_client_phone : true) && clientPhones.length > 0;
    const showDateTime = configured ? printSettings.show_date_time : true;
    const showClientBlock = showClientId || showClientName || showPppoe || showClientPhone || showDateTime;
    const showItemHeader = configured ? printSettings.show_item_amount_header : true;
    const showAmountInWords = configured ? printSettings.show_total_amount_in_words : false;
    const showThankYou = configured ? printSettings.show_thank_you : true;
    const showSupport = (configured ? printSettings.show_company_support_number : true) && Boolean(companySupportPhone);
    const showFooter = showAmountInWords || showThankYou || showSupport || footerNote !== null;

    const bodyText = configured
        ? "leading-[var(--receipt-line-height)]"
        : "text-[28px] font-bold leading-[36px]";
    const titleText = configured
        ? "leading-[var(--receipt-line-height)]"
        : "text-[36px] font-bold leading-[44px]";
    const itemText = configured
        ? "leading-[var(--receipt-line-height)]"
        : "text-[24px] font-bold leading-[30px]";
    const lineHeight = configured ? receiptLineHeight(printSettings.font_size, printSettings.line_spacing) : undefined;
    const companyNameStyle = configured && lineHeight
        ? withColor(scaledTextStyle(printSettings.font_size, lineHeight, printSettings.size_company), accent)
        : undefined;
    const totalsStyle = configured && lineHeight
        ? scaledTextStyle(printSettings.font_size, lineHeight, printSettings.size_totals)
        : undefined;
    const footerStyle = configured && lineHeight
        ? scaledTextStyle(printSettings.font_size, lineHeight, printSettings.size_footer)
        : undefined;
    const paddingX = configured ? receiptContentPaddingX(printSettings.content_spacing) : undefined;
    const itemLabelClass = paddingX === 0 ? "min-w-0 break-words" : "min-w-0 truncate";

    if (configured && printSettings.mode === "basic") {
        return (
            <BasicInvoiceReceipt
                className={className}
                printSettings={printSettings}
                t={t}
                rootStyle={designStyle}
                rootData={designData}
                widthClassName={widthClassName}
                inkClassName={inkClassName}
                accent={accent}
                logo={logo}
                companyName={companyName}
                companyAddress={companyAddress}
                companySupportPhone={companySupportPhone}
                stamp={basicStamp}
                clientNames={clientNames}
                clientPppoeUsernames={clientPppoeUsernames}
                clientContacts={clientContacts}
                totalBillLabel={t(showClientDue ? "invoice.receipt.total_due" : "invoice.receipt.total_bill")}
                totalBill={(advancePayment ? advancePayment.bill : billAfterDiscount) + otherDueTotal}
                paidLabel={t(paidFromAdvance && !advancePayment ? "invoice.receipt.paid_advance" : "invoice.receipt.paid")}
                paid={advancePayment ? advancePayment.received : totals.currentPaid}
                totalDue={(advancePayment ? advancePayment.due : totals.amountDue) + otherDueTotal}
                // As the payment left it, so a reprint shows the same.
                advanceInHand={advancePayment ? advancePayment.advance_left : advanceInHand}
                previousAdvance={advancePayment ? advancePayment.previous_advance : 0}
                showAmountInWords={showAmountInWords}
                showThankYou={showThankYou}
                showSupport={showSupport}
            />
        );
    }

    return (
        <div
            className={cn(
                "invoice-receipt-root mx-auto box-border max-w-full overflow-visible bg-white pb-[24px] pt-[16px] text-black",
                widthClassName,
                configured ? paddingX === 0 && "[overflow-wrap:anywhere]" : "px-[16px]",
                className,
            )}
            data-receipt-root
            data-receipt-variant={configured ? "custom" : "original"}
            data-receipt-font-size={configured ? printSettings.font_size : undefined}
            data-receipt-font-weight={configured ? printSettings.font_weight : undefined}
            data-receipt-padding-x={configured ? paddingX : undefined}
            {...designData}
            style={configured ? {
                fontSize: `${printSettings.font_size}px`,
                fontWeight: printSettings.font_weight,
                lineHeight: `${lineHeight}px`,
                ["--receipt-line-height" as string]: `${lineHeight}px`,
                paddingLeft: `${paddingX}px`,
                paddingRight: `${paddingX}px`,
                ...designStyle,
            } : undefined}
        >
            {(showCompanyBlock || showClientBlock) && (
                <div data-receipt-header>
                    {showCompanyBlock && (
                        <div
                            className={cn(ruleClass("bottom", divider), "pb-[12px]", headerAlign, inkClassName)}
                            style={ruleStyle}
                        >
                            {logo}
                            {showCompanyName && (
                                <h3 className={cn("break-words", titleText)} style={companyNameStyle}>{companyName}</h3>
                            )}
                            {showCompanyAddress && (
                                <p className={cn("mt-[6px] break-words", bodyText)}>{companyAddress}</p>
                            )}
                            {showCompanyPhone && (
                                <p className={cn("mt-[4px] break-words", bodyText)}>
                                    {t("invoice.receipt.phone")}: {companyPhone}
                                </p>
                            )}
                            {headerNote && (
                                <p className={cn("mt-[4px] break-words", bodyText)} data-receipt-header-note>
                                    {headerNote}
                                </p>
                            )}
                        </div>
                    )}

                    {showClientBlock && (
                        <div className={cn("space-y-[4px] py-[12px]", ruleClass("bottom", divider))} style={ruleStyle}>
                            {showClientId && (
                                <ReceiptPair
                                    label={t("invoice.receipt.client_id")}
                                    value={clientIds.join(", ")}
                                    className={bodyText}
                                    inkClassName={inkClassName}
                                />
                            )}
                            {showClientName && (
                                <ReceiptPair
                                    label={t("invoice.receipt.client")}
                                    value={clientNames.length > 0 ? clientNames.join(", ") : "—"}
                                    className={bodyText}
                                    inkClassName={inkClassName}
                                />
                            )}
                            {showPppoe && (
                                <ReceiptPair
                                    label={t("invoice.receipt.pppoe_id")}
                                    value={clientPppoeUsernames.join(", ")}
                                    className={bodyText}
                                    inkClassName={inkClassName}
                                />
                            )}
                            {showClientPhone && (
                                <ReceiptPair
                                    label={t("common.phone")}
                                    value={clientPhones.join(", ")}
                                    className={bodyText}
                                    inkClassName={inkClassName}
                                />
                            )}
                            {showDateTime && (
                                <ReceiptPair
                                    label={t("invoice.receipt.date")}
                                    value={printedDateTimeText}
                                    className={bodyText}
                                    inkClassName={inkClassName}
                                />
                            )}
                        </div>
                    )}
                </div>
            )}

            {showItemHeader && (
                <div
                    className={cn(
                        "flex items-start justify-between gap-[12px] py-[8px]",
                        ruleClass("bottom", divider),
                        inkClassName,
                        bodyText,
                    )}
                    style={ruleStyle}
                    data-receipt-items-head
                >
                    <span>{t("invoice.receipt.item")}</span>
                    <span>{t("invoice.receipt.amount")}</span>
                </div>
            )}
            <div data-receipt-items-body className="py-[8px]">
                {invoiceGroups.map((group, groupIndex) => (
                    <div key={group.key} className="invoice-group">
                        {groupIndex > 0 && (
                            <div
                                className={cn("invoice-group-separator my-[8px]", ruleClass("top", divider))}
                                style={ruleStyle}
                                data-receipt-item-row
                            />
                        )}
                        {group.lines.length > 0 ? (
                            group.lines.map((line: ReceiptItem, lineIndex: number) => (
                                <div
                                    key={line.key}
                                    className={cn(
                                        "flex items-baseline justify-between gap-[8px] break-inside-avoid py-[4px]", inkClassName,
                                        itemText,
                                    )}
                                    data-receipt-item-row
                                >
                                    <span className={itemLabelClass}>
                                        {lineIndex === 0 ? `${group.itemLabel}: ` : ""}
                                        {line.description} {line.quantity}x{formatMoney(line.unitPrice)}
                                    </span>
                                    <span className="shrink-0 tabular-nums">{formatMoney(line.amount)}</span>
                                </div>
                            ))
                        ) : (
                            <div
                                className={cn(
                                    "flex items-baseline justify-between gap-[8px] break-inside-avoid py-[4px]", inkClassName,
                                    itemText,
                                )}
                                data-receipt-item-row
                            >
                                <span className={itemLabelClass}>{group.itemLabel}: —</span>
                                <span className="shrink-0 tabular-nums">{formatMoney(0)}</span>
                            </div>
                        )}
                    </div>
                ))}
            </div>

            <div
                className={cn("space-y-[4px] break-inside-avoid pt-[12px]", ruleClass("top", divider))}
                style={ruleStyle}
                data-receipt-summary
            >
                <ReceiptPair
                    label={t("invoice.receipt.sub_total")}
                    value={formatMoney(totals.subTotal)}
                    className={bodyText}
                    inkClassName={inkClassName}
                    style={totalsStyle}
                />
                <ReceiptPair
                    label={t("invoice.receipt.discount")}
                    value={formatMoney(totals.totalDiscount)}
                    className={bodyText}
                    inkClassName={inkClassName}
                    style={totalsStyle}
                />
                {totals.previousPaid > 0 && (
                    <ReceiptPair
                        label={t("invoice.receipt.previous_paid")}
                        value={formatMoney(totals.previousPaid)}
                        className={bodyText}
                        inkClassName={inkClassName}
                        style={totalsStyle}
                    />
                )}
                <ReceiptPair
                    label={t("invoice.receipt.total")}
                    value={formatMoney(totals.totalAmount - totals.previousPaid)}
                    className={titleText}
                    inkClassName={inkClassName}
                    style={withColor(totalsStyle, accent)}
                />
                <ReceiptPair
                    label={t(paidFromAdvance ? "invoice.receipt.paid_advance" : "invoice.receipt.paid")}
                    value={formatMoney(totals.currentPaid)}
                    className={bodyText}
                    inkClassName={inkClassName}
                    style={totalsStyle}
                />
                {totals.amountDue > 0 && (
                    <ReceiptPair
                        label={t("invoice.receipt.due")}
                        value={formatMoney(totals.amountDue)}
                        className={titleText}
                        inkClassName={inkClassName}
                        style={totalsStyle}
                    />
                )}
                {showClientDue && (
                    <>
                        <ReceiptPair
                            label={t("invoice.receipt.other_due")}
                            value={formatMoney(otherDueTotal)}
                            className={bodyText}
                            inkClassName={inkClassName}
                            style={totalsStyle}
                        />
                        <ReceiptPair
                            label={t("invoice.receipt.total_due")}
                            value={formatMoney(totals.amountDue + otherDueTotal)}
                            className={titleText}
                            inkClassName={inkClassName}
                            style={withColor(totalsStyle, accent)}
                        />
                    </>
                )}
                {advanceInHand > 0 && (
                    <ReceiptPair
                        label={t("invoice.receipt.advance_in_hand")}
                        value={formatMoney(advanceInHand)}
                        className={bodyText}
                        inkClassName={inkClassName}
                        style={totalsStyle}
                    />
                )}
                {showFooter && (
                    <div
                        className={cn("mt-[12px] pt-[12px] text-center", ruleClass("top", divider), inkClassName, bodyText)}
                        style={ruleStyle}
                    >
                        {showAmountInWords && (
                            <p className="break-words" style={footerStyle}>
                                {amountInWords(totals.currentPaid)} {t("invoice.receipt.only")}
                            </p>
                        )}
                        {showThankYou && (
                            <p
                                className={cn("break-words", showAmountInWords && "mt-[12px]")}
                                style={footerStyle}
                                data-receipt-thanks
                            >
                                {thanksText}
                            </p>
                        )}
                        {showSupport && (
                            <p
                                className={cn("break-words", (showThankYou || showAmountInWords) && "mt-[6px]")}
                                style={footerStyle}
                            >
                                {t("common.help")}: {companySupportPhone}
                            </p>
                        )}
                        {footerNote && (
                            <p
                                className={cn(
                                    "break-words",
                                    (showThankYou || showAmountInWords || showSupport) && "mt-[6px]",
                                )}
                                style={footerStyle}
                                data-receipt-footer-note
                            >
                                {footerNote}
                            </p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default InvoiceReceipt;
