"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import CompanyForm from "@/components/companies/company-form";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { Banknote, Building2, Check, Eye, FilePlus, History, UserX, X } from "lucide-react";
import { ReferralDetail, ReferralSellerDetail, ReferralTermValue } from "@/components/referrals/referral-detail";
import { ReferralDecisionForm } from "@/components/referrals/referral-form";
import { ReferralContractForm, ReferralDeactivateForm } from "@/components/referrals/referral-seller-form";
import { referralMoney } from "@/components/referrals/referral-amount";
import type { ReferralActions, ReferralRow, ReferralSeller } from "@/components/referrals/referral-type";
import { usePermissions } from "@/context/app-provider";
import { cn } from "@/lib/utils";

const statusStyles = {
  pending: "bg-muted text-muted-foreground",
  payable: "bg-primary/10 text-primary",
  paid: "border-primary/25 text-primary",
  rejected: "bg-destructive/10 text-destructive",
};

function ReferralStatus({ status }: { status: ReferralRow["status"] }) {
  const { t } = useTranslation();
  return <span className={cn("inline-flex whitespace-nowrap rounded-full border border-transparent px-2 py-0.5 text-xs font-medium", statusStyles[status])}>
    {t(`referral.status.${status}`)}
  </span>;
}

function CommissionCell({ row }: { row: ReferralRow }) {
  const { t, i18n } = useTranslation();
  const amount = row.status === "pending" ? row.pending_amount_minor : row.commission_amount_minor;
  const fallback = row.status === "pending" ? "referral.tbd" : "referral.unavailable";
  return (
    <div className="whitespace-nowrap tabular-nums">
      <div className="font-medium">{amount === null ? t(fallback) : referralMoney(amount, i18n.language)}</div>
      {row.is_estimate && <small className="text-muted-foreground">{t("referral.estimated")}</small>}
    </div>
  );
}

/**
 * A referral row's actions (⚙ → Row actions on the referrals / platform referrals
 * page). What the row allows comes from the API (`actions`) and the user's permissions.
 */
function ReferralRowActions({ row, endpoint, actions }: { row: ReferralRow; endpoint: string; actions?: ReferralActions }) {
  const { hasPermission } = usePermissions();
  const pending = row.status === "pending";
  const rowActions: RowAction[] = [
    {
      key: "details",
      label: "referral.details",
      icon: Eye,
      showLabel: true,
      permitted: hasPermission(`${endpoint}.show`),
      dialog: (state) => <ReferralDetail row={row} endpoint={endpoint} {...state} />,
    },
    {
      key: "create_company",
      label: "referral.actions.create_company",
      icon: Building2,
      showLabel: true,
      permitted: hasPermission("platform-referrals.attribute") && hasPermission("companies.create"),
      visible: pending && !row.tenant_linked && row.demo_request_id == null && !!actions?.can_attribute,
      dialog: (state) => <CompanyForm referral={{ uuid: row.uuid, prospectName: row.prospect_name }} {...state} />,
    },
    {
      key: "approve",
      label: "referral.actions.approve",
      icon: Check,
      showLabel: true,
      permitted: hasPermission("platform-referrals.approve"),
      visible: pending && !!row.tenant_available && !!actions?.can_approve,
      dialog: (state) => <ReferralDecisionForm row={row} operation="approve" {...state} />,
    },
    {
      key: "reject",
      label: "referral.actions.reject",
      icon: X,
      showLabel: true,
      permitted: hasPermission("platform-referrals.reject"),
      visible: pending && !!actions?.can_reject,
      dialog: (state) => <ReferralDecisionForm row={row} operation="reject" {...state} />,
    },
    {
      key: "payout",
      label: "referral.actions.payout",
      icon: Banknote,
      showLabel: true,
      permitted: hasPermission("platform-referrals.payout"),
      visible: row.status === "payable" && !!actions?.can_record_payout,
      dialog: (state) => <ReferralDecisionForm row={row} operation="payout" {...state} />,
    },
  ];
  return <RowActions actions={rowActions} defaultStyle="icons" />;
}

function ReferralSellerName({ row }: { row: ReferralRow }) {
  const { t } = useTranslation();
  return row.seller && <div className="min-w-28">
    <div className="font-medium">{row.seller.display_name}</div>
    <small className="text-muted-foreground">{t(`referral.seller_type.${row.seller.seller_type}`)}</small>
  </div>;
}

export function referralColumns(endpoint: string, actions?: ReferralActions): ColumnDef<ReferralRow>[] {
  const sellerColumn: ColumnDef<ReferralRow> = {
    id: "seller",
    meta: { className: "hidden md:table-cell" },
    header: ({ column }) => <DataTableColumnHeader column={column} title="referral.seller" />,
    cell: ({ row }) => <ReferralSellerName row={row.original} />,
    enableSorting: false,
  };
  return [
    {
      accessorKey: "prospect_name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="referral.fields.prospect_name" />,
      cell: ({ row }) => <span className="block min-w-24 break-words font-medium">{row.original.prospect_name}</span>,
      enableSorting: false,
    },
    ...(endpoint === "platform-referrals" ? [sellerColumn] : []),
    {
      id: "terms",
      meta: { className: "hidden sm:table-cell" },
      header: ({ column }) => <DataTableColumnHeader column={column} title="referral.fields.commission_type" />,
      cell: ({ row }) => <ReferralTermValue terms={row.original} />,
      enableSorting: false,
    },
    {
      accessorKey: "status",
      header: ({ column }) => <DataTableColumnHeader column={column} title="referral.fields.status" />,
      cell: ({ row }) => <ReferralStatus status={row.original.status} />,
      enableSorting: false,
    },
    {
      id: "commission",
      header: ({ column }) => <DataTableColumnHeader column={column} title="referral.commission" />,
      cell: ({ row }) => <CommissionCell row={row.original} />,
      enableSorting: false,
    },
    {
      id: "actions",
      header: ({ column }) => <DataTableColumnHeader column={column} title="common.actions" className="justify-end" />,
      cell: ({ row }) => <ReferralRowActions row={row.original} endpoint={endpoint} actions={actions} />,
      enableSorting: false,
      enableHiding: false,
    },
  ];
}

function SellerType({ seller }: { seller: ReferralSeller }) {
  const { t } = useTranslation();
  return <>{t(`referral.seller_type.${seller.seller_type}`)}</>;
}

function SellerStatus({ seller }: { seller: ReferralSeller }) {
  const { t } = useTranslation();
  return <>{t(`common.${seller.status}`)}</>;
}

/** A referral seller row's actions (⚙ → Row actions on the referral sellers page). */
function SellerActions({ seller }: { seller: ReferralSeller }) {
  const { hasPermission } = usePermissions();
  const actions: RowAction[] = [
    {
      key: "contract_history",
      label: "referral.contract_history",
      icon: History,
      showLabel: true,
      permitted: hasPermission("platform-referral-sellers.show"),
      dialog: (state) => <ReferralSellerDetail seller={seller} {...state} />,
    },
    {
      key: "contract",
      label: "referral.actions.contract",
      icon: FilePlus,
      showLabel: true,
      permitted: hasPermission("platform-referral-sellers.contracts.create"),
      dialog: (state) => <ReferralContractForm seller={seller} {...state} />,
    },
    {
      key: "deactivate",
      label: "referral.actions.deactivate",
      icon: UserX,
      showLabel: true,
      permitted: hasPermission("platform-referral-sellers.deactivate"),
      visible: seller.status === "active",
      dialog: (state) => <ReferralDeactivateForm seller={seller} {...state} />,
    },
  ];
  return <RowActions actions={actions} defaultStyle="icons" />;
}

export const referralSellerColumns: ColumnDef<ReferralSeller>[] = [
  {
    accessorKey: "display_name",
    header: ({ column }) => <DataTableColumnHeader column={column} title="referral.seller" />,
    enableSorting: false,
  },
  {
    accessorKey: "seller_type",
    header: ({ column }) => <DataTableColumnHeader column={column} title="referral.fields.seller_type" />,
    cell: ({ row }) => <SellerType seller={row.original} />,
    enableSorting: false,
  },
  {
    accessorKey: "code",
    header: ({ column }) => <DataTableColumnHeader column={column} title="referral.fields.code" />,
    enableSorting: false,
  },
  {
    accessorKey: "status",
    header: ({ column }) => <DataTableColumnHeader column={column} title="referral.fields.status" />,
    cell: ({ row }) => <SellerStatus seller={row.original} />,
    enableSorting: false,
  },
  {
    id: "actions",
    header: ({ column }) => <DataTableColumnHeader column={column} title="common.actions" className="justify-end" />,
    cell: ({ row }) => <SellerActions seller={row.original} />,
    enableHiding: false,
    enableSorting: false,
  },
];
