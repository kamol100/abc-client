"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Ban, CircleDollarSign, HelpCircle, Layers, PackageX, UserPlus } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { MyButton } from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import StatChips, { type StatChip } from "@/components/stat-chips";
import { SubscriptionRolloutColumns } from "@/components/subscription/subscription-rollout-column";
import {
  applicableKeys,
  type RolloutApplyResult,
  type RolloutKind,
  type RolloutPayload,
} from "@/components/subscription/subscription-rollout-type";
import { usePermissions } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";

const CHIPS: { kind: RolloutKind; icon: StatChip["icon"]; tone?: string }[] = [
  { kind: "assign", icon: UserPlus, tone: "text-primary" },
  { kind: "slab", icon: Layers, tone: "text-primary" },
  { kind: "price", icon: CircleDollarSign },
  { kind: "contact", icon: HelpCircle, tone: "text-destructive" },
  { kind: "not_sold", icon: PackageX, tone: "text-destructive" },
  { kind: "no_plan", icon: Ban, tone: "text-muted-foreground" },
];

/**
 * The platform's rollout after editing the plans: the same rows as `subscription:rollout --dry-run`.
 * Each applicable row can be applied alone, or all at once after a confirmation. A change starts
 * with the subscriber's next bill.
 */
export default function SubscriptionRolloutTable() {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { data, isLoading, isFetching } = useApiQuery<ApiResponse<RolloutPayload>>({
    queryKey: ["company-subscriptions", "rollout"],
    url: "company-subscriptions/rollout",
  });
  const rows = data?.data?.rows ?? [];
  const keys = applicableKeys(rows);
  const applyAll = useApiMutation<ApiResponse<RolloutApplyResult>, { keys: string[] }>({
    url: "/company-subscriptions/rollout",
    method: "POST",
    invalidateKeys: "company-subscriptions",
    successMessage: "subscription.rollout.applied_all",
  });

  const chips: StatChip[] = CHIPS.map(({ kind, icon, tone }) => ({
    key: kind,
    label: `subscription.rollout.kinds.${kind}`,
    icon,
    tone,
    format: "count",
    amount: data?.data?.summary?.[kind] ?? 0,
  }));

  const toolbar: DataTableToolbarConfig = {
    title: t("subscription.rollout.title"),
    end: [
      {
        key: "apply-all",
        show: hasPermission("company-subscriptions.edit"),
        node: (
          <MyButton
            action="save"
            variant="default"
            title="subscription.rollout.apply_all"
            disabled={keys.length === 0}
            onClick={() => setConfirmOpen(true)}
          />
        ),
      },
    ],
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{t("subscription.rollout.intro")}</p>
      <StatChips items={chips} isLoading={isLoading} />
      <DataTable
        data={rows}
        columns={SubscriptionRolloutColumns}
        isLoading={isLoading}
        isFetching={isFetching}
        toolbar={toolbar}
        emptyMessage="subscription.rollout.empty"
      />
      <MyDialog
        size="md"
        title="subscription.rollout.apply_all_title"
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        showFooter
        confirmText="subscription.rollout.apply_all"
        // Awaited: the dialog closes once the rows are applied and stays open on an error.
        onConfirm={async () => {
          await applyAll.mutateAsync({ keys });
        }}
        loading={applyAll.isPending}
        preventCloseOnLoading
      >
        <p className="text-sm">{t("subscription.rollout.apply_all_detail", { count: keys.length })}</p>
      </MyDialog>
    </div>
  );
}
