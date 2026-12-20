"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Ban, CircleDollarSign, HelpCircle, Layers, PackageX, UserPlus } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { MyButton } from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import StatChips, { type StatChip } from "@/components/stat-chips";
import { SubscriptionRolloutColumns } from "@/components/subscription/subscription-rollout-column";
import {
  applicableKeys,
  rolloutChunks,
  rolloutResultText,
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
  const { data, isLoading, isFetching, error: listError } = useApiQuery<ApiResponse<RolloutPayload>>({
    queryKey: ["company-subscriptions", "rollout"],
    url: "company-subscriptions/rollout",
  });
  const rows = data?.data?.rows ?? [];
  const keys = applicableKeys(rows);
  const queryClient = useQueryClient();
  const applyChunk = useApiMutation<RolloutApplyResult, { keys: string[] }>({
    url: "/company-subscriptions/rollout",
    method: "POST",
  });
  const [applying, setApplying] = useState(false);

  /**
   * Sends the keys in requests of ROLLOUT_CHUNK, one after another. A request that fails stops
   * the run (its error is shown by the mutation); what was applied before it is still reported,
   * and the list is read again once at the end either way.
   */
  const applyAll = async () => {
    const counts = { applied: 0, skipped: 0 };
    setApplying(true);
    try {
      for (const chunk of rolloutChunks(keys)) {
        const result = await applyChunk.mutateAsync({ keys: chunk });
        counts.applied += result?.applied?.length ?? 0;
        counts.skipped += result?.skipped?.length ?? 0;
      }
      (counts.applied > 0 ? toast.success : toast.info)(rolloutResultText(counts, t));
    } catch (error) {
      if (counts.applied + counts.skipped > 0) {
        toast.info(t("subscription.rollout.result_stopped", counts));
      }
      throw error;
    } finally {
      setApplying(false);
      void queryClient.invalidateQueries({ queryKey: ["company-subscriptions"] });
    }
  };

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
        error={listError}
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
        onConfirm={applyAll}
        loading={applying}
        preventCloseOnLoading
      >
        <p className="text-sm">{t("subscription.rollout.apply_all_detail", { count: keys.length })}</p>
      </MyDialog>
    </div>
  );
}
