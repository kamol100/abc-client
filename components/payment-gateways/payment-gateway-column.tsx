"use client";

import { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { CheckCircle2, CircleDashed, Edit } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import { usePermissions } from "@/context/app-provider";
import type { PaymentGatewayRow } from "./payment-gateway-type";
import PaymentGatewayStatusToggle from "./payment-gateway-status-toggle";
import PaymentGatewayDefaultAction from "./payment-gateway-default-action";
import PaymentGatewayForm from "./payment-gateway-form";

export function getPaymentGatewayColumns(): ColumnDef<PaymentGatewayRow>[] {
  return [
    {
      accessorKey: "name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="payment_gateway.name.label" />
      ),
      cell: ({ row }) => <PaymentGatewayNameCell gateway={row.original} />,
      enableHiding: false,
      enableSorting: false,
    },
    {
      accessorKey: "provider",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="payment_gateway.provider.label" />
      ),
      cell: ({ row }) => <PaymentGatewayProviderCell gateway={row.original} />,
      enableSorting: false,
    },
    {
      accessorKey: "mode",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="payment_gateway.mode.label" />
      ),
      cell: ({ row }) => <PaymentGatewayModeCell gateway={row.original} />,
      enableSorting: false,
    },
    {
      accessorKey: "currency",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="payment_gateway.currency.label" />
      ),
      cell: ({ row }) => (
        <span className="uppercase text-muted-foreground">{row.original.currency ?? "—"}</span>
      ),
      enableSorting: false,
    },
    {
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="common.status" />
      ),
      cell: ({ row }) => (
        <PaymentGatewayStatusToggle
          gatewayId={row.original.id}
          status={row.original.status ?? "inactive"}
        />
      ),
      enableSorting: false,
    },
    {
      id: "actions",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          className="flex justify-end capitalize mr-3"
          title="common.actions"
        />
      ),
      cell: ({ row }) => <PaymentGatewayActionsCell gateway={row.original} />,
    },
  ];
}

function PaymentGatewayNameCell({ gateway }: { gateway: PaymentGatewayRow }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2">
      <span className="font-medium capitalize">{gateway.name}</span>
      {gateway.is_default && (
        <Badge variant="secondary" className="gap-1">
          <CheckCircle2 className="h-3 w-3" />
          {t("payment_gateway.badges.default")}
        </Badge>
      )}
    </div>
  );
}

function PaymentGatewayProviderCell({ gateway }: { gateway: PaymentGatewayRow }) {
  const { t } = useTranslation();
  return (
    <Badge variant="outline" className="capitalize">
      {t(`payment_gateway.provider.options.${gateway.provider}`)}
    </Badge>
  );
}

function PaymentGatewayModeCell({ gateway }: { gateway: PaymentGatewayRow }) {
  const { t } = useTranslation();
  const mode = gateway.mode ?? "sandbox";
  const tone =
    mode === "live"
      ? "theme-badge-success"
      : "theme-badge-warning";
  return (
    <Badge variant="outline" className={`${tone} gap-1`}>
      <CircleDashed className="h-3 w-3" />
      {t(`payment_gateway.mode.options.${mode}`)}
    </Badge>
  );
}

/** A payment gateway row's actions (⚙ → Row actions on the payment gateways list). */
function PaymentGatewayActionsCell({ gateway }: { gateway: PaymentGatewayRow }) {
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("payment-gateways.edit");
  const canDelete = hasPermission("payment-gateways.delete");
  const canSetDefault = hasPermission("payment-gateways.default");

  if (!canEdit && !canDelete && !canSetDefault) {
    return <span className="text-muted-foreground">—</span>;
  }

  const actions: RowAction[] = [
    // Set default stays off, as before:
    // {canSetDefault && (
    //   <PaymentGatewayDefaultAction
    //     gatewayId={gateway.id}
    //     isDefault={Boolean(gateway.is_default)}
    //   />
    // )}
    {
      key: "edit",
      label: "payment_gateway.edit_title",
      icon: Edit,
      permitted: canEdit,
      dialog: (state) => (
        <PaymentGatewayForm
          mode="edit"
          data={{ id: gateway.id }}
          api="payment-gateways"
          method="PUT"
          {...state}
        />
      ),
    },
    deleteRowAction({
      api_url: `/payment-gateways/${gateway.id}`,
      keys: "paymentGateways",
      confirmMessage: "payment_gateway.delete_confirmation",
      buttonText: "common.confirm_delete",
      permitted: canDelete,
    }),
  ];

  return <RowActions actions={actions} defaultStyle="icons" empty={null} className="mr-3" />;
}
