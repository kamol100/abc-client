"use client";

import { FC } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { MyDialog } from "@/components/my-dialog";
import DatePicker from "@/components/form/DatePicker";
import { Switch } from "@/components/ui/switch";
import useApiMutation from "@/hooks/use-api-mutation";
import type { HealthReport } from "@/components/system-health/system-health-model";
import { toApiDateString } from "@/lib/helper/helper";

// The calendar stores a Date; the API takes Y-m-d.
type Values = { termination_date: Date | string; active: boolean };

type Props = {
  client: { uuid: string; name: string };
  onClose: () => void;
  onReport: (report: HealthReport) => void;
};

/**
 * Company manager inside a reseller's panel: give a client with no termination date its date
 * and choose whether it stays active. Starts on Inactive; Inactive switches the client off on
 * its router when saved.
 */
const SystemHealthTerminationDialog: FC<Props> = ({ client, onClose, onReport }) => {
  const { t } = useTranslation();
  const form = useForm<Values>({ defaultValues: { termination_date: "", active: false } });
  const active = form.watch("active");

  const save = useApiMutation<HealthReport, { termination_date: string; status: number }>({
    url: `system-health/clients/${client.uuid}/termination`,
    method: "PUT",
    successMessage: "system_health.termination.saved",
    onSuccess: onReport,
  });

  const handleConfirm = async () => {
    const valid = await form.trigger("termination_date");
    if (!valid) throw new Error("invalid");
    const values = form.getValues();
    const date = toApiDateString(values.termination_date);
    if (!date) throw new Error("invalid");
    await save.mutateAsync({ termination_date: date, status: values.active ? 1 : 0 });
  };

  return (
    <MyDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="system_health.termination.title"
      description={client.name}
      onConfirm={handleConfirm}
      confirmText="system_health.termination.save"
      loading={save.isPending}
      preventCloseOnLoading
      size="sm"
    >
      <FormProvider {...form}>
        <form className="grid gap-4" onSubmit={(event) => event.preventDefault()} data-testid="health-termination-form">
          <DatePicker
            name="termination_date"
            label={{ labelText: "system_health.termination.date", mandatory: true }}
            placeholder="system_health.termination.date_placeholder"
            dateFormat="yyyy-MM-dd"
            rules={{ required: t("system_health.termination.date_required") }}
          />
          <div className="flex items-start justify-between gap-3 rounded-md border p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {active ? t("system_health.termination.active") : t("system_health.termination.inactive")}
              </p>
              {/* Both hints take the same room, so the switch does not move the dialog. */}
              <p className="min-h-8 text-xs text-muted-foreground">
                {active ? t("system_health.termination.active_hint") : t("system_health.termination.inactive_hint")}
              </p>
            </div>
            <Switch
              checked={active}
              onCheckedChange={(checked) => form.setValue("active", checked)}
              aria-label={t("system_health.termination.status")}
              data-testid="health-termination-status"
            />
          </div>
        </form>
      </FormProvider>
    </MyDialog>
  );
};

export default SystemHealthTerminationDialog;
