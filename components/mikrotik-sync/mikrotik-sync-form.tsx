"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Import, RefreshCw, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import Label from "@/components/label";
import MyButton, { type MyButtonActionType } from "@/components/my-button";
import { MyDialog, useMyDialogClose } from "@/components/my-dialog";
import SelectDropdown from "@/components/select-dropdown";
import { MikrotikSyncNetworkFieldSchema } from "@/components/mikrotik-sync/mikrotik-sync-form-schema";
import MikrotikSyncReportView from "@/components/mikrotik-sync/mikrotik-sync-report";
import {
  MikrotikSyncNetworkInput,
  MikrotikSyncNetworkPayload,
  type MikrotikSyncReport,
  MikrotikSyncReportSchema,
  MikrotikSyncNetworkSchema,
} from "@/components/mikrotik-sync/mikrotik-sync-type";
import { Form } from "@/components/ui/form";
import useApiMutation from "@/hooks/use-api-mutation";

type MikrotikSyncAction = "load" | "resolve";

const ACTION_CONFIG: Record<
  MikrotikSyncAction,
  {
    apiUrl: string;
    buttonKey: string;
    buttonAction: MyButtonActionType;
    icon: LucideIcon;
    successMessageKey: string;
    descriptionKey: string;
  }
> = {
  load: {
    apiUrl: "/mikrotik-sync/load",
    buttonKey: "mikrotik_sync.sync.actions.load",
    buttonAction: "import",
    icon: Import,
    successMessageKey: "mikrotik_sync.messages.load_success",
    descriptionKey: "mikrotik_sync.sync.descriptions.load",
  },
  resolve: {
    apiUrl: "/mikrotik-sync/resolve-all",
    buttonKey: "mikrotik_sync.sync.actions.all_sync",
    buttonAction: "sync",
    icon: RefreshCw,
    successMessageKey: "mikrotik_sync.messages.all_sync_success",
    descriptionKey: "mikrotik_sync.sync.descriptions.resolve",
  },
};

/** The dialog lists at most this many skipped clients; the summary still carries the full count. */
const SKIPPED_LIST_LIMIT = 100;

/**
 * Network select + submit. Closes its dialog after a successful run, except when All Sync
 * skipped some clients: then the dialog stays open and lists them with the reason.
 *
 * All Sync is answered in batches. The form keeps requesting the next batch until the API
 * reports none left, so a large network never hits the server's request time limit.
 */
function MikrotikSyncForm({ action }: { action: MikrotikSyncAction }) {
  const { t } = useTranslation();
  const closeDialog = useMyDialogClose();
  const [report, setReport] = useState<MikrotikSyncReport | null>(null);
  const [syncedSoFar, setSyncedSoFar] = useState<number | null>(null);
  const form = useForm<MikrotikSyncNetworkInput>({
    resolver: zodResolver(MikrotikSyncNetworkSchema),
    mode: "onSubmit",
  });
  const config = ACTION_CONFIG[action];
  const [networkField] = MikrotikSyncNetworkFieldSchema();
  const { mutateAsync, isPending } = useApiMutation<unknown, MikrotikSyncNetworkPayload>({
    url: config.apiUrl,
    method: "POST",
    invalidateKeys: "mikrotik-sync",
  });
  const running = syncedSoFar !== null;

  const finish = () => {
    form.reset();
    toast.success(t(config.successMessageKey));
    closeDialog?.();
  };

  const submit = async (values: MikrotikSyncNetworkPayload) => {
    if (action !== "resolve") {
      // A failed request is already reported by the mutation hook.
      await mutateAsync(values).then(finish, () => undefined);
      return;
    }

    const total: MikrotikSyncReport = { synced: 0, skipped_count: 0, skipped: [] };
    let afterId: number | null = null;
    let failed = false;
    setSyncedSoFar(0);
    try {
      do {
        const data: unknown = await mutateAsync(afterId === null ? values : { ...values, after_id: afterId });
        const batch = MikrotikSyncReportSchema.safeParse(data);
        if (!batch.success) break;
        total.synced += batch.data.synced;
        total.skipped_count += batch.data.skipped_count;
        total.skipped.push(...batch.data.skipped.slice(0, SKIPPED_LIST_LIMIT - total.skipped.length));
        setSyncedSoFar(total.synced);
        const next: number | null = batch.data.next_after_id ?? null;
        // A cursor that does not move forward would repeat the same batch forever.
        afterId = next !== null && (afterId === null || next > afterId) ? next : null;
      } while (afterId !== null);
    } catch {
      // The mutation hook already showed the error; what was synced before it is still reported.
      failed = true;
    } finally {
      setSyncedSoFar(null);
    }

    if (failed && total.synced + total.skipped_count === 0) return;
    if (!failed && total.skipped_count === 0) {
      finish();
      return;
    }
    form.reset();
    if (!failed) toast.warning(t("mikrotik_sync.messages.all_sync_partial"));
    setReport(total);
  };

  if (report) return <MikrotikSyncReportView report={report} onClose={() => closeDialog?.()} />;
  if (!networkField || networkField.type !== "dropdown") return null;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit((values) => submit(values))} className="flex flex-col gap-4">
        <div>
          <Label label={networkField.label} />
          <SelectDropdown
            name={networkField.name}
            api={networkField.api}
            placeholder={networkField.placeholder}
          />
        </div>
        {action === "resolve" && (
          <p aria-live="polite" className="min-h-4 text-xs text-muted-foreground">
            {running && syncedSoFar > 0 ? t("mikrotik_sync.sync.report.progress", { synced: syncedSoFar }) : ""}
          </p>
        )}
        <div className="flex justify-end">
          <MyButton
            action={config.buttonAction}
            type="submit"
            size="default"
            variant="default"
            loading={isPending || running}
            title={t(config.buttonKey)}
            className="w-full sm:w-auto"
          />
        </div>
      </form>
    </Form>
  );
}

/**
 * Toolbar button that opens the Import (load) or All Sync (resolve) form in a
 * dialog. Icon only on phones, icon + label from md up.
 */
export default function MikrotikSyncActionButton({ action }: { action: MikrotikSyncAction }) {
  const { t } = useTranslation();
  const config = ACTION_CONFIG[action];
  const Icon = config.icon;

  return (
    <MyDialog
      size="md"
      title={config.buttonKey}
      description={config.descriptionKey}
      trigger={
        <MyButton
          type="button"
          action={config.buttonAction}
          size="default"
          variant="outline"
          className="shrink-0 max-md:w-9 max-md:px-0"
          aria-label={t(config.buttonKey)}
        >
          <Icon aria-hidden />
          <span className="hidden md:inline">{t(config.buttonKey)}</span>
        </MyButton>
      }
    >
      <MikrotikSyncForm action={action} />
    </MyDialog>
  );
}
