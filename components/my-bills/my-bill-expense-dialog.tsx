"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import FormBuilder from "@/components/form-wrapper/form-builder";
import type { FormFieldConfig } from "@/components/form-wrapper/form-builder-type";
import { billDay, myBillExpenseSchema, type MyBillRow } from "@/components/my-bills/my-bill-type";
import { MyDialog } from "@/components/my-dialog";
import { formatMoney } from "@/lib/helper/helper";
import { fundBalanceHint } from "@/components/funds/fund-balance-hint";

type Props = {
    bill: MyBillRow;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

const fields: FormFieldConfig[] = [
    {
        type: "dropdown",
        name: "fund_id",
        label: { labelText: "my_bill.expense.fund.label", mandatory: true },
        placeholder: "my_bill.expense.fund.placeholder",
        api: "/dropdown-funds",
        selectedHint: fundBalanceHint,
        valueKey: "fund",
        valueMapping: { idKey: "id", labelKey: "name" },
    },
    {
        type: "dropdown",
        name: "expense_type_id",
        label: { labelText: "my_bill.expense.type.label", mandatory: true },
        placeholder: "my_bill.expense.type.placeholder",
        api: "/dropdown-expense-types",
        valueKey: "expenseType",
        valueMapping: { idKey: "id", labelKey: "name" },
    },
    {
        type: "date",
        name: "expense_date",
        label: { labelText: "my_bill.expense.date.label" },
        placeholder: "my_bill.expense.date.label",
    },
    {
        type: "text",
        name: "voucher",
        label: { labelText: "my_bill.expense.voucher.label" },
        placeholder: "my_bill.expense.voucher.label",
    },
    {
        type: "textarea",
        name: "note",
        label: { labelText: "my_bill.expense.note.label" },
        placeholder: "my_bill.expense.note.placeholder",
        rows: 2,
    },
];

/**
 * Records a paid bill as the account's own expense: the fund the money left and the expense type
 * are chosen here, the amount is what was paid with new money. Once per bill.
 */
const MyBillExpenseDialog: FC<Props> = ({ bill, open, onOpenChange }) => {
    const { t } = useTranslation();
    const lastPayment = bill.payments[bill.payments.length - 1];
    const paidOn = lastPayment?.paid_on ? new Date(`${billDay(lastPayment.paid_on)}T00:00:00`) : new Date();

    return (
        <MyDialog open={open} onOpenChange={onOpenChange} title="my_bill.expense.title" size="lg">
            <dl className="mb-4 grid grid-cols-2 gap-x-4 gap-y-1 rounded-md border p-3 text-sm">
                <dt className="text-muted-foreground">{t("my_bill.columns.number")}</dt>
                <dd className="text-right font-medium">{bill.number ?? "—"}</dd>
                <dt className="text-muted-foreground">{t("my_bill.expense.amount")}</dt>
                <dd className="text-right font-semibold">৳{formatMoney(bill.expense_amount)}</dd>
            </dl>
            <p className="mb-4 text-sm text-muted-foreground">{t("my_bill.expense.hint")}</p>
            <FormBuilder
                formSchema={fields}
                grids={2}
                data={{ fund_id: "", expense_type_id: "", expense_date: paidOn, voucher: bill.number ?? "", note: "" }}
                api={`/my-bills/${bill.id}/expense`}
                mode="create"
                method="POST"
                schema={myBillExpenseSchema}
                queryKey="my-bills,expenses,funds,fund-transactions"
                submitTitle="my_bill.expense.submit"
                successMessage="my_bill.expense.success"
                preventDuplicateSubmit
                onClose={() => onOpenChange(false)}
                onSuccess={() => onOpenChange(false)}
            />
        </MyDialog>
    );
};

export default MyBillExpenseDialog;
