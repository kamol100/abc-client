"use client";

import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/helper/helper";
import { ColumnDef } from "@tanstack/react-table";
import { Edit, Search } from "lucide-react";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import { Badge } from "@/components/ui/badge";
import SalaryShow from "@/components/salaries/salary-show";
import { SalaryRow } from "@/components/salaries/salary-type";

/** A salary row's actions (⚙ → Row actions on the salaries list). No permission checks, as before. */
function SalaryRowActions({ salary }: { salary: SalaryRow }) {
  const salaryId = String(salary.id);
  const actions: RowAction[] = [
    {
      key: "details",
      label: "common.salary_details",
      icon: Search,
      dialog: (state) => <SalaryShow salary={salary} {...state} />,
    },
    {
      key: "edit",
      label: "salary.edit.title",
      icon: Edit,
      href: `/salaries/edit/${salaryId}`,
    },
    deleteRowAction({
      api_url: `/salaries/${salaryId}`,
      keys: "salaries",
      visible: salary.status !== "repay",
    }),
  ];

  return <RowActions actions={actions} defaultStyle="icons" className="mr-2" />;
}

const STATUS_STYLES: Record<string, string> = {
  paid: "theme-badge-success",
  pending: "theme-badge-warning",
  approved: "theme-badge-info",
  repay: "theme-badge-info",
  cancelled: "theme-badge-danger",
};

const TYPE_STYLES: Record<string, string> = {
  monthly: "theme-badge-info",
  advance: "theme-badge-warning",
};

export const SalaryColumns: ColumnDef<SalaryRow>[] = [
  {
    accessorKey: "staff.name",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="salary.staff.label" />
    ),
    cell: ({ row }) => (
      <div className="w-[120px] capitalize font-medium">
        {row.original.staff?.name ?? "N/A"}
      </div>
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "date",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="common.date" />
    ),
    cell: ({ row }) => <span className="text-sm">{row.original.date}</span>,
  },
  {
    accessorKey: "amount",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="salary.amount.label" />
    ),
    cell: ({ row }) => (
      <span className="font-semibold text-primary">
        ৳{formatMoney(row.original.amount)}
      </span>
    ),
  },
  {
    accessorKey: "salary_type",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="salary.salary_type.label" />
    ),
    cell: ({ row }) => {
      const type = row.original.salary_type;
      return (
        <Badge className={cn(TYPE_STYLES[type])}>
          <span className="capitalize">{type}</span>
        </Badge>
      );
    },
  },
  {
    accessorKey: "status",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="common.status" />
    ),
    cell: ({ row }) => {
      const status = row.original.status;
      return (
        <Badge className={cn(STATUS_STYLES[status])}>
          <span className="capitalize">{status}</span>
        </Badge>
      );
    },
  },
  {
    id: "actions",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="common.actions" className="flex justify-end mr-2" />
    ),
    cell: ({ row }) => <SalaryRowActions salary={row.original} />,
  },
];
