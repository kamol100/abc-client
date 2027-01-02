import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";

/**
 * Without "view all payments" a staff member sees only what they collected: the collector
 * filter is always their own staff id ("0", nothing, when they have none). The list and
 * its print both send the query through here.
 */
export function scopePaymentParams(
    params: Record<string, string>,
    canViewAllPayments: boolean,
    ownStaffId?: string | number | null,
): Record<string, string> {
    if (canViewAllPayments) return params;
    const staffId = ownStaffId == null ? "" : String(ownStaffId).trim();
    return { ...params, staff_id: staffId === "" ? "0" : staffId };
}

export function paymentListParams(
    filter: string | null,
    canViewAllPayments: boolean,
    ownStaffId?: string | number | null,
): Record<string, string> | undefined {
    const params = scopePaymentParams(
        filter ? Object.fromEntries(new URLSearchParams(filter)) : {},
        canViewAllPayments,
        ownStaffId,
    );

    return Object.keys(params).length > 0 ? params : undefined;
}

/**
 * @param withReseller the reseller that paid (wallet recharges and reseller bills). For the
 * company's own staff: a reseller only sees its own payments.
 */
export const PaymentFilterSchema = (canViewAllPayments: boolean, withReseller = false): FieldConfig[] => {
    const resellerFilter: FieldConfig[] = withReseller
        ? [{
            type: "dropdown",
            name: "bill_to_reseller_id",
            placeholder: "payment.reseller.label",
            api: "/dropdown-resellers",
            valueMapping: { idKey: "id", labelKey: "name" },
        }]
        : [];

    return [
        {
            type: "dateRange",
            name: "payment_date",
            placeholder: "payment.payment_date.label",
        },
        {
            type: "text",
            name: "track_id",
            placeholder: "payment.invoice_id.placeholder",
            watchForFilter: true,
        },
        {
            type: "dropdown",
            name: "staff_id",
            placeholder: "payment.collect_by.label",
            api: "/dropdown-staffs",
            valueMapping: { idKey: "id", labelKey: "name" },
            isDisabled: !canViewAllPayments,
        },
        {
            type: "dropdown",
            name: "client_id",
            placeholder: "payment.client.label",
            api: "/dropdown-clients",
            valueMapping: { idKey: "id", labelKey: "name" },
        },
        ...resellerFilter,
        {
            type: "dropdown",
            name: "fund_id",
            placeholder: "payment.fund.label",
            api: "/dropdown-funds",
            valueMapping: { idKey: "id", labelKey: "name" },
        },
        {
            type: "dropdown",
            name: "zone_id",
            placeholder: "zone.name.label",
            api: "/dropdown-zones",
            valueMapping: { idKey: "id", labelKey: "name" },
        },
    ];
};

export default PaymentFilterSchema;
