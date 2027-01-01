import type { FormFieldConfig } from "@/components/form-wrapper/form-builder-type";
import { fundBalanceHint } from "@/components/funds/fund-balance-hint";

type CompanyWalletFormFieldOptions = {
  /** A reseller's wallet: SMS balance is the only choice, so the field is left out. */
  smsOnly?: boolean;
};

const CompanyWalletFormFieldSchema = ({ smsOnly = false }: CompanyWalletFormFieldOptions = {}): FormFieldConfig[] => [
  // Which of the wallet's two balances the money buys.
  ...(smsOnly
    ? []
    : [{
      type: "dropdown",
      name: "balance_type",
      label: {
        labelText: "wallet.balance_type.label",
        mandatory: true,
      },
      placeholder: "wallet.balance_type.placeholder",
      options: [
        { value: "account", label: "wallet.balance_type.options.account" },
        { value: "sms", label: "wallet.balance_type.options.sms" },
      ],
      isClearable: false,
      isSearchable: false,
    } satisfies FormFieldConfig]),
  {
    type: "dropdown",
    name: "recharge_method",
    label: {
      labelText: "company_wallet.recharge_method.label",
      mandatory: true,
    },
    placeholder: "company_wallet.recharge_method.placeholder",
    options: [
      {
        value: "cash",
        label: "company_wallet.recharge_method.options.cash",
      },
      {
        value: "bank",
        label: "company_wallet.recharge_method.options.bank",
      },
    ],
    isClearable: false,
    isSearchable: false,
  },
  {
    type: "number",
    name: "balance",
    label: {
      labelText: "company_wallet.balance.label",
      mandatory: true,
    },
    placeholder: "company_wallet.balance.placeholder",
  },
  {
    // The platform fund that received the money: the receipt is booked there.
    type: "dropdown",
    name: "fund_id",
    label: {
      labelText: "company_wallet.fund.label",
      mandatory: true,
    },
    placeholder: "company_wallet.fund.placeholder",
    api: "/dropdown-funds",
    selectedHint: fundBalanceHint,
  },
];

export default CompanyWalletFormFieldSchema;
