"use client";

import { forwardRef, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { parseLanguage } from "@/lib/i18n/languages";
import {
    formatInvoiceAmount,
    formatInvoiceCount,
    formatInvoiceDigits,
    type InvoiceViewModel,
} from "@/components/invoices/invoice-view-model";

type SummaryRow = {
    key: string;
    label: string;
    value: string;
    emphasize?: boolean;
    /** Small lines under the row, on screen only (not on the printed invoice). */
    details?: { key: string; text: string }[];
};

const statusLabelKey = (status: string | null): string | null => {
    if (status === "paid") return "invoice.status.paid";
    if (status === "due") return "invoice.status.due";
    if (status === "partial" || status === "partial_paid") return "invoice.status.partial_paid";
    return null;
};

export const InvoiceViewDocument = forwardRef<HTMLDivElement, { model: InvoiceViewModel }>(
    function InvoiceViewDocument({ model }, ref) {
        const { t, i18n } = useTranslation();
        const language = parseLanguage(i18n.language);
        const amountText = (value: number) => formatInvoiceAmount(value, language);
        const countText = (value: number) => formatInvoiceCount(value, language);
        const numberText = (value: string | null) => (value ? formatInvoiceDigits(value, language) : "—");
        const [logoFailed, setLogoFailed] = useState(false);
        const showLogo = Boolean(model.merchantLogoUrl) && !logoFailed;

        useEffect(() => {
            setLogoFailed(false);
        }, [model.merchantLogoUrl]);

        const statusKey = statusLabelKey(model.status);
        const statusLabel = statusKey ? t(statusKey) : model.status;

        const meta = [
            { key: "number", label: t("invoice.invoice_id"), value: model.invoiceNumber },
            model.invoiceDate
                ? { key: "date", label: t("invoice.view.invoice_date"), value: model.invoiceDate }
                : null,
            model.dueDate
                ? { key: "due", label: t("invoice.due_date.label"), value: model.dueDate }
                : null,
            { key: "bill", label: t("invoice.view.total_bill"), value: amountText(model.total) },
        ].filter((item): item is { key: string; label: string; value: string } => Boolean(item));

        const summary: SummaryRow[] = [
            { key: "subtotal", label: t("invoice.reports.sub_total"), value: amountText(model.subTotal) },
            ...(model.lineDiscount > 0
                ? [{ key: "line-discount", label: t("invoice.line.discount.label"), value: amountText(model.lineDiscount) }]
                : []),
            ...(model.discount > 0
                ? [{
                      key: "discount",
                      label: t("invoice.discount.label"),
                      value: amountText(model.discount),
                      // Who gave it: for staff, so it stays off the customer's printed copy.
                      details: model.discountsApplied.map((item) => ({
                          key: item.key,
                          text: t("invoice.view.discount_by", {
                              amount: amountText(item.amount),
                              name: item.appliedBy ?? "—",
                              date: numberText(item.appliedAt),
                          }),
                      })),
                  }]
                : []),
            ...(model.partialAmount > 0
                ? [{ key: "partial", label: t("invoice.partial_amount.label"), value: amountText(model.partialAmount) }]
                : []),
            ...(model.amountPaid > 0
                ? [{ key: "paid", label: t("invoice.reports.paid"), value: amountText(model.amountPaid) }]
                : []),
            ...(model.amountDue > 0
                ? [{ key: "due", label: t("invoice.receipt.due"), value: amountText(model.amountDue) }]
                : []),
            ...(model.advanceInHand > 0
                ? [{ key: "advance-in-hand", label: t("invoice.receipt.advance_in_hand"), value: amountText(model.advanceInHand) }]
                : []),
            ...(model.paymentMethod
                ? [{ key: "method", label: t("invoice.fund.label"), value: model.paymentMethod }]
                : []),
            ...(model.paymentDate
                ? [{ key: "paid-on", label: t("invoice.payment_date.label"), value: model.paymentDate }]
                : []),
            ...(model.transactionId
                ? [{ key: "txn", label: t("invoice.pay.transaction_id.label"), value: model.transactionId }]
                : []),
            ...(model.reference
                ? [{ key: "reference", label: t("invoice.pay.reference.label"), value: model.reference }]
                : []),
            {
                key: "total",
                label: t("invoice.reports.total"),
                value: amountText(model.total),
                emphasize: true,
            },
        ];

        return (
            <div
                ref={ref}
                className="invoice-view-sheet bg-white px-4 py-5 text-sm text-neutral-900 sm:px-6"
            >
                <div className="invoice-view-header flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                        {showLogo ? (
                            <img
                                src={model.merchantLogoUrl ?? ""}
                                alt={model.merchantName ?? ""}
                                onError={() => setLogoFailed(true)}
                                className="h-14 w-auto max-w-[180px] object-contain object-left"
                            />
                        ) : (
                            model.merchantName && (
                                <p className="text-lg font-bold leading-tight">{model.merchantName}</p>
                            )
                        )}
                    </div>
                    <div className="sm:text-right">
                        <h2 className="text-2xl font-bold tracking-wide">{t("invoice.view.heading")}</h2>
                        {statusLabel && (
                            <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-neutral-700">
                                {statusLabel}
                            </p>
                        )}
                    </div>
                </div>

                <div className="invoice-view-meta mt-4 flex flex-col gap-2 bg-neutral-100 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                    {meta.map((item) => (
                        <p key={item.key} className="min-w-0">
                            <span className="font-medium">{item.label}:</span>{" "}
                            <span className="break-words">{item.value}</span>
                        </p>
                    ))}
                </div>

                <div className="invoice-view-parties mt-2 grid grid-cols-1 gap-4 bg-neutral-100 px-4 py-3 sm:grid-cols-2">
                    <div className="min-w-0">
                        <p className="font-semibold">{t("invoice.view.merchant")}:</p>
                        <div className="mt-1 space-y-0.5 break-words leading-5">
                            {model.merchantName && <p>{model.merchantName}</p>}
                            {model.merchantAddress && (
                                <p className="whitespace-pre-wrap">{model.merchantAddress}</p>
                            )}
                            {model.merchantPhone && <p>{model.merchantPhone}</p>}
                        </div>
                    </div>
                    <div className="min-w-0">
                        <p className="font-semibold">{t("invoice.view.customer")}:</p>
                        <div className="mt-1 space-y-0.5 break-words leading-5">
                            <div className="flex items-center gap-2">
                                <div className="w-16">{t("common.name")}:</div>
                                <p>{model.customerName ?? "—"}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-16">{t("invoice.receipt.client_id")}:</div>
                                <p>{numberText(model.customerCode)}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-16">{t("client.address.label")}:</div>
                                <div className="flex items-center gap-2">
                                    <p className="whitespace-pre-wrap">{model.customerAddress ?? "—"}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-16">{t("common.phone")}:</div>
                                <p>{numberText(model.customerPhone)}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[520px] border-collapse text-sm print:min-w-0">
                        <thead>
                            <tr className="bg-black text-left text-white">
                                <th className="px-3 py-2 font-semibold">{t("invoice.view.product")}</th>
                                <th className="w-16 px-3 py-2 text-center font-semibold">{t("invoice.receipt.qty")}</th>
                                <th className="w-28 px-3 py-2 text-right font-semibold">{t("invoice.view.unit_price")}</th>
                                <th className="w-28 px-3 py-2 text-right font-semibold">{t("invoice.receipt.total")}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {model.lines.length > 0 ? (
                                model.lines.map((line) => (
                                    <tr key={line.key} className="invoice-view-avoid-break border-b border-neutral-200 align-top">
                                        <td className="px-3 py-3">
                                            <p className="whitespace-pre-wrap break-words font-medium">{line.description}</p>
                                            {line.discount > 0 && (
                                                <p className="mt-1 text-xs text-neutral-600">
                                                    {t("invoice.line.discount.label")}: {amountText(line.discount)}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-3 py-3 text-center">{countText(line.quantity)}</td>
                                        <td className="px-3 py-3 text-right">{amountText(line.unitPrice)}</td>
                                        <td className="px-3 py-3 text-right">{amountText(line.amount)}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr className="border-b border-neutral-200">
                                    <td colSpan={4} className="px-3 py-4 text-neutral-500">—</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>


                <div className="invoice-view-bottom mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                        {model.note && (
                            <div className="invoice-view-note px-3">
                                <p className="font-semibold">{t("invoice.note.label")}:</p>
                                <p data-invoice-note className="mt-1 whitespace-pre-wrap break-words leading-5">
                                    {model.note}
                                </p>
                            </div>
                        )}
                    </div>
                    <div className="invoice-view-totals invoice-view-avoid-break w-full sm:w-72">
                        {summary.map((row) => (
                            <div
                                key={row.key}
                                className={cn(
                                    "px-3 py-2",
                                    row.emphasize
                                        ? "border-y-2 border-neutral-900 font-bold"
                                        : "border-b border-neutral-300",
                                )}
                            >
                                <div className="flex items-start justify-between gap-4">
                                    <span className={row.emphasize ? undefined : "font-semibold"}>{row.label}</span>
                                    <span className="text-right">{row.value}</span>
                                </div>
                                {row.details && row.details.length > 0 && (
                                    <ul data-invoice-discount-by className="mt-1 space-y-0.5 text-xs text-neutral-600 print:hidden">
                                        {row.details.map((detail) => (
                                            <li key={detail.key}>{detail.text}</li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    },
);

InvoiceViewDocument.displayName = "InvoiceViewDocument";

