import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";

/** Wallet transaction list filters. Names match the API query parameters. */
export const WalletTransactionFilterSchema = (): FieldConfig[] => [
    {
        type: "text",
        name: "note",
        placeholder: "wallet.note_filter_placeholder",
        watchForFilter: true,
    },
    {
        type: "dropdown",
        name: "transaction_type",
        placeholder: "wallet.transaction_type.placeholder",
        options: [
            { value: "deposit", label: "wallet.transaction_type.options.deposit" },
            { value: "refund", label: "wallet.transaction_type.options.refund" },
            { value: "deduction", label: "wallet.transaction_type.options.deduction" },
        ],
    },
    {
        type: "dropdown",
        name: "balance_type",
        placeholder: "wallet.balance_type.placeholder",
        options: [
            { value: "account", label: "wallet.balance_type.options.account" },
            { value: "sms", label: "wallet.balance_type.options.sms" },
        ],
    },
    {
        type: "dropdown",
        name: "recharge_method",
        placeholder: "wallet.method.placeholder",
        options: [
            { value: "cash", label: "wallet.method.options.cash" },
            { value: "bank", label: "wallet.method.options.bank" },
            { value: "bkash", label: "wallet.method.options.bkash" },
            { value: "paystation", label: "wallet.method.options.paystation" },
        ],
    },
];

export default WalletTransactionFilterSchema;
