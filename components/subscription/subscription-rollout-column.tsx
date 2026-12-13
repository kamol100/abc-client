"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { MyButton } from "@/components/my-button";
import { Badge } from "@/components/ui/badge";
import { usePermissions } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import {
  rolloutResultText,
  slabText,
  type RolloutApplyResult,
  type RolloutRow,
  type RolloutSlab,
} from "@/components/subscription/subscription-rollout-type";
import { cn } from "@/lib/utils";

/** Applicable kinds stand out; the ones only the platform can settle are muted. */
const KIND_VARIANT: Record<RolloutRow["kind"], "default" | "secondary" | "destructive" | "outline"> = {
  assign: "default",
  slab: "default",
  price: "secondary",
  contact: "destructive",
  not_sold: "destructive",
  no_plan: "outline",
};

function Money({ amount, period }: { amount: number | null; period: RolloutRow["billing_period"] }) {
  const { t } = useTranslation();
  if (amount === null) return <span className="text-muted-foreground">-</span>;
  return (
    <span className="tabular-nums">
      ৳{amount.toLocaleString()} / {t(`subscription.period.${period ?? "month"}`)}
    </span>
  );
}

function Slab({ slab }: { slab: RolloutSlab | null }) {
  const { t } = useTranslation();
  const text = slabText(slab);
  if (!text) return null;
  return <span className="text-xs text-muted-foreground">{t("subscription.rollout.slab", text)}</span>;
}

/** Applies one row; the API works it out again first, so a row that no longer applies is skipped. */
function ApplyButton({ row }: { row: RolloutRow }) {
  const { hasPermission } = usePermissions();
  const { t } = useTranslation();
  const apply = useApiMutation<RolloutApplyResult, { keys: string[] }>({
    url: "/company-subscriptions/rollout",
    method: "POST",
    invalidateKeys: "company-subscriptions",
    onSuccess: (result) => {
      const counts = { applied: result?.applied?.length ?? 0, skipped: result?.skipped?.length ?? 0 };
      (counts.applied > 0 ? toast.success : toast.info)(rolloutResultText(counts, t));
    },
  });
  if (!row.applicable || !hasPermission("company-subscriptions.edit")) return null;

  return (
    <MyButton action="save" title="subscription.rollout.apply" loading={apply.isPending} onClick={() => apply.mutate({ keys: [row.key] })} />
  );
}

export const SubscriptionRolloutColumns: ColumnDef<RolloutRow>[] = [
  {
    id: "subscriber",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.rollout.subscriber" />,
    cell: function Cell({ row }) {
      const { t } = useTranslation();
      const r = row.original;
      return (
        <span className="flex flex-col">
          <span className="font-medium">{r.reseller?.name ?? r.company.name}</span>
          <span className="text-xs text-muted-foreground">
            {r.reseller ? t("subscription.rollout.reseller_of", { company: r.company.name }) : t("subscription.plan.audience_value.company")}
          </span>
        </span>
      );
    },
  },
  {
    accessorKey: "kind",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.rollout.kind" />,
    cell: function Cell({ row }) {
      const { t } = useTranslation();
      const kind = row.original.kind;
      return (
        <Badge variant={KIND_VARIANT[kind]} className={cn("whitespace-nowrap", !row.original.applicable && "opacity-80")}>
          {t(`subscription.rollout.kinds.${kind}`)}
        </Badge>
      );
    },
  },
  {
    accessorKey: "clients",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.rollout.clients" />,
    cell: ({ row }) => <span className="tabular-nums">{row.original.clients.toLocaleString()}</span>,
  },
  {
    id: "now",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.rollout.now" />,
    cell: ({ row }) => {
      const r = row.original;
      if (!r.plan) return <span className="text-muted-foreground">-</span>;
      return (
        <span className="flex flex-col">
          <span>{r.plan.name}</span>
          <Slab slab={r.slab} />
          <Money amount={r.price} period={r.billing_period} />
        </span>
      );
    },
  },
  {
    id: "moves_to",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.rollout.moves_to" />,
    cell: function Cell({ row }) {
      const { t } = useTranslation();
      const r = row.original;
      if (!r.applicable) {
        return <span className="text-xs text-muted-foreground">{t(`subscription.rollout.hints.${r.kind}`)}</span>;
      }
      return (
        <span className="flex flex-col">
          {r.new_plan ? <span>{r.new_plan.name}</span> : null}
          <Slab slab={r.new_slab} />
          <Money amount={r.new_price} period={r.billing_period} />
        </span>
      );
    },
  },
  {
    id: "legacy",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.rollout.legacy" />,
    cell: ({ row }) =>
      row.original.legacy.length > 0 ? (
        <span className="text-xs">{row.original.legacy.join(", ")}</span>
      ) : (
        <span className="text-muted-foreground">-</span>
      ),
  },
  {
    id: "actions",
    header: () => null,
    cell: ({ row }) => <ApplyButton row={row.original} />,
  },
];
