"use client";

import { ReactNode, useRef, useState } from "react";
import type { FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { z } from "zod";
import FormBuilder from "@/components/form-wrapper/form-builder";
import { FormFieldConfig } from "@/components/form-wrapper/form-builder-type";
import MikrotikSyncReportView from "@/components/mikrotik-sync/mikrotik-sync-report";
import {
  MikrotikBulkImportBatchSchema,
  type MikrotikSyncReport,
} from "@/components/mikrotik-sync/mikrotik-sync-type";
import { MyDialog, useMyDialogClose } from "@/components/my-dialog";
import useApiMutation from "@/hooks/use-api-mutation";
import { apiErrorText, toApiDateString } from "@/lib/helper/helper";
import { reportClientLimit } from "@/lib/subscription/client-limit";

/** The dialog lists at most this many skipped clients; the summary still carries the full count. */
const SKIPPED_LIST_LIMIT = 100;
const REPORT_KEYS = "mikrotik_sync.bulk.report";

const MikrotikSyncBulkSchema = z
  .object({
    import_scope: z.enum(["selected", "company"]),
    import_as: z.enum(["own", "reseller"]),
    reseller_id: z.number().nullable().optional(),
    // The end date the reseller's imported clients start with; blank for none.
    termination_date: z.date().nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.import_as === "reseller" && !value.reseller_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reseller_id"],
        message: "mikrotik_sync.bulk.reseller.errors.required",
      });
    }
  });

/** Today at local midnight, the way the calendar holds a date. */
function today(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function MikrotikSyncBulkFieldSchema(selectedLabel: string, companyLabel: string): FormFieldConfig[] {
  return [
    {
      type: "radio",
      name: "import_scope",
      label: { labelText: "mikrotik_sync.bulk.scope.label" },
      direction: "col",
      defaultValue: "selected",
      options: [
        { label: selectedLabel, value: "selected" },
        { label: companyLabel, value: "company" },
      ],
    },
    {
      type: "radio",
      name: "import_as",
      label: { labelText: "mikrotik_sync.bulk.import_as.label" },
      direction: "col",
      defaultValue: "own",
      options: [
        { label: "mikrotik_sync.bulk.import_as.options.own", value: "own" },
        { label: "mikrotik_sync.bulk.import_as.options.reseller", value: "reseller" },
      ],
      // The termination date starts on today each time the owner is chosen; it can be changed or cleared.
      onChange: { set: { termination_date: today() } },
    },
    {
      type: "dropdown",
      name: "reseller_id",
      label: { labelText: "mikrotik_sync.bulk.reseller.label", mandatory: true },
      placeholder: "mikrotik_sync.bulk.reseller.placeholder",
      api: "/dropdown-resellers",
      valueMapping: { idKey: "id", labelKey: "name" },
      isClearable: true,
      visibleWhen: { field: "import_as", equals: "reseller", resetValue: null },
    },
    {
      type: "date",
      name: "termination_date",
      label: { labelText: "mikrotik_sync.bulk.termination_date.label" },
      placeholder: "mikrotik_sync.bulk.termination_date.placeholder",
      visibleWhen: { field: "import_as", equals: "reseller", resetValue: null },
    },
  ];
}

type MikrotikSyncBulkDialogProps = {
  trigger: ReactNode;
  importIds: string[];
  unimportedCount: number;
  onImported: () => void;
};

/**
 * Scope and owner choice + submit. The API imports in batches; the form keeps requesting the next
 * batch until none is left, so a large import never hits the server's request time limit.
 *
 * Closes after a clean run. When some clients were skipped the dialog stays open and lists them
 * with the reason.
 */
function MikrotikSyncBulkForm({
  importIds,
  unimportedCount,
  onImported,
}: Omit<MikrotikSyncBulkDialogProps, "trigger">) {
  const closeDialog = useMyDialogClose();
  const { t } = useTranslation();
  const [report, setReport] = useState<MikrotikSyncReport | null>(null);
  const [importedSoFar, setImportedSoFar] = useState<number | null>(null);
  // Set by a run that has something to report; read when the form asks to close.
  const pendingReport = useRef<MikrotikSyncReport | null>(null);
  const { mutateAsync } = useApiMutation<unknown, FieldValues>({
    url: "/mikrotik-sync/bulk-import",
    method: "POST",
    invalidateKeys: "mikrotik-sync",
    // The form (first batch) or this component (later batch) shows the error once.
    ignoreError: () => true,
  });

  const finish = () => {
    onImported();
    closeDialog?.();
  };

  const importInBatches = async (payload: FieldValues) => {
    const total: MikrotikSyncReport = { synced: 0, skipped_count: 0, skipped: [] };
    let afterId: number | null = null;
    let failed = false;
    pendingReport.current = null;
    setImportedSoFar(0);
    try {
      do {
        const data: unknown = await mutateAsync(afterId === null ? payload : { ...payload, after_id: afterId });
        const batch = MikrotikBulkImportBatchSchema.safeParse(data);
        if (!batch.success) break;
        total.synced += batch.data.imported;
        total.skipped_count += batch.data.skipped_count;
        total.skipped.push(...batch.data.skipped.slice(0, SKIPPED_LIST_LIMIT - total.skipped.length));
        setImportedSoFar(total.synced);
        const next: number | null = batch.data.next_after_id ?? null;
        // A cursor that does not move forward would repeat the same batch forever.
        afterId = next !== null && (afterId === null || next > afterId) ? next : null;
      } while (afterId !== null);
    } catch (error) {
      // Nothing done yet: the form shows the error and stays open.
      if (total.synced + total.skipped_count === 0) throw error;
      // Otherwise what was imported before the failure is still reported.
      if (!reportClientLimit(error)) toast.error(apiErrorText(error, t));
      failed = true;
    } finally {
      setImportedSoFar(null);
    }

    if (failed || total.skipped_count > 0) {
      pendingReport.current = total;
      if (!failed) toast.warning(t("mikrotik_sync.messages.bulk_import_partial"));
    } else {
      toast.success(t("mikrotik_sync.messages.bulk_import_success"));
    }
    return total;
  };

  if (report) return <MikrotikSyncReportView report={report} i18nPrefix={REPORT_KEYS} onClose={finish} />;

  return (
    <div className="flex flex-col gap-2">
      <FormBuilder
        formSchema={MikrotikSyncBulkFieldSchema(
          t("mikrotik_sync.bulk.scope.options.selected", { count: importIds.length }),
          t("mikrotik_sync.bulk.scope.options.company", { count: unimportedCount }),
        )}
        schema={MikrotikSyncBulkSchema}
        data={{ import_scope: "selected", import_as: "own", reseller_id: null, termination_date: null }}
        mode="create"
        queryKey="mikrotik-sync"
        submitTitle="mikrotik_sync.actions.import"
        grids={1}
        onSubmit={importInBatches}
        onClose={() => {
          if (pendingReport.current) {
            setReport(pendingReport.current);
            return;
          }
          finish();
        }}
        transformPayload={(values) => ({
          import_id: values.import_scope === "company" ? [] : importIds,
          all_import: values.import_scope === "company",
          reseller_id:
            values.import_as === "reseller" && typeof values.reseller_id === "number"
              ? values.reseller_id
              : null,
          termination_date:
            values.import_as === "reseller" && values.termination_date instanceof Date
              ? toApiDateString(values.termination_date)
              : null,
        })}
      />
      <p aria-live="polite" className="min-h-4 text-xs text-muted-foreground">
        {importedSoFar !== null && importedSoFar > 0 ? t(`${REPORT_KEYS}.progress`, { synced: importedSoFar }) : ""}
      </p>
    </div>
  );
}

export default function MikrotikSyncBulkDialog({
  trigger,
  importIds,
  unimportedCount,
  onImported,
}: MikrotikSyncBulkDialogProps) {
  return (
    <MyDialog
      size="md"
      title="mikrotik_sync.bulk.title"
      description="mikrotik_sync.bulk.description"
      trigger={trigger}
    >
      <MikrotikSyncBulkForm
        importIds={importIds}
        unimportedCount={unimportedCount}
        onImported={onImported}
      />
    </MyDialog>
  );
}
