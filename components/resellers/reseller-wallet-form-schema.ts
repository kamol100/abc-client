import type { FormFieldConfig } from "@/components/form-wrapper/form-builder-type";
import { fundBalanceHint } from "@/components/funds/fund-balance-hint";

const ResellerWalletFormFieldSchema = (): FormFieldConfig[] => [
  {
    type: "number",
    name: "balance",
    label: {
      labelText: "reseller.wallet_recharge.balance.label",
      mandatory: true,
    },
    placeholder: "reseller.wallet_recharge.balance.placeholder",
  },
  {
    type: "dropdown",
    name: "fund_id",
    label: {
      labelText: "reseller.wallet_recharge.fund.label",
      mandatory: true,
    },
    placeholder: "reseller.wallet_recharge.fund.placeholder",
    api: "/dropdown-funds",
    selectedHint: fundBalanceHint,
  },
  {
    type: "textarea",
    name: "note",
    label: {
      labelText: "wallet.note.label",
    },
    placeholder: "wallet.note.placeholder",
    rows: 2,
  },
];

export default ResellerWalletFormFieldSchema;
