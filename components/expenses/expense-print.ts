import type { PrintReportConfig } from "@/components/data-table/print/print-report-types";
import { EXPENSE_STATUS_OPTIONS, type ExpenseRow } from "@/components/expenses/expense-type";

/** Print on the expenses list: every column the API returns, vendor and note as extras. */
export const EXPENSE_PRINT_REPORT: PrintReportConfig<ExpenseRow> = {
  id: "expenses",
  title: "expense.print.title",
  url: "expenses",
  dateField: "expense_date",
  columns: [
    { id: "expense_id", label: "expense.expense_id.label", listColumn: "expense_id", value: (row) => row.expense_id },
    { id: "expense_date", label: "expense.expense_date.label", listColumn: "expense_date", value: (row) => row.expense_date },
    { id: "voucher", label: "expense.voucher.label", listColumn: "voucher", value: (row) => row.voucher },
    { id: "staff", label: "expense.staff.label", listColumn: "staff.name", groupable: true, value: (row) => row.staff?.name },
    { id: "fund", label: "expense.fund.label", listColumn: "fund.name", groupable: true, value: (row) => row.fund?.name },
    { id: "zone", label: "expense.zone.label", listColumn: "zone.name", groupable: true, value: (row) => row.zone?.name },
    {
      id: "expense_type",
      label: "expense.expense_type.label",
      listColumn: "expenseType.name",
      groupable: true,
      value: (row) => row.expenseType?.name,
    },
    { id: "vendor", label: "expense.vendor.label", groupable: true, value: (row) => row.vendor?.name },
    { id: "note", label: "common.note", wrap: true, value: (row) => row.note },
    {
      id: "status",
      label: "common.status",
      listColumn: "status",
      groupable: true,
      value: (row, t) => {
        const option = EXPENSE_STATUS_OPTIONS.find((item) => item.value === row.status);
        return option ? t(option.label) : row.status;
      },
    },
    { id: "amount", label: "expense.amount.label", listColumn: "amount", money: true, value: (row) => row.amount },
  ],
};
