"use client";

import { FC, useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { z } from "zod";
import Switch from "@/components/form/switch";
import FormBuilder from "@/components/form-wrapper/form-builder";
import type { FormFieldConfig } from "@/components/form-wrapper/form-builder-type";
import { MyDialog } from "@/components/my-dialog";
import { ResellerRow } from "@/components/resellers/reseller-type";
import {
    clientAutoInactiveTimeSetting,
    readSetting,
    SettingsPayloadSchema,
    toPayload,
} from "@/components/settings/core/values";
import type { SettingValue } from "@/components/settings/registry/define";
import { fieldOf, settingLabelKey } from "@/components/settings/registry/fields";
import { SettingControl } from "@/components/settings/ui/setting-controls";
import { SettingInfo } from "@/components/settings/ui/settings-panel";
import { SID_PREFIX_APPLY_FIELD, useSidPrefixConfirm } from "@/components/settings/ui/sid-prefix-confirm";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";

/** On: the reseller's clients are made inactive on their termination date. The company has the same switch for its own clients. */
const SETTING_KEY = "auto_inactive_client_termination_date" as const;
/** Hour of day (00–23) when the reseller's clients are made inactive. Same key as the company setting. */
const TIME_KEY = "auto_inactive_client_time" as const;
/**
 * The SID the reseller's next new client gets. The company sets it here, unless it gave the
 * reseller the permission to set its own (then it is on the reseller's settings page instead).
 */
const NEXT_ID_KEY = "client_next_id" as const;
/** Letters in front of the SID of the reseller's clients. Set by the same side as the next ID. */
const PREFIX_KEY = "client_sid_prefix" as const;
type ResellerSettingKey = typeof SETTING_KEY | typeof TIME_KEY | typeof NEXT_ID_KEY | typeof PREFIX_KEY;

/** GET /company/settings?reseller_uuid=… */
type ResellerSettingsResponse = ApiResponse<{
    settings: Record<string, unknown>;
    reseller_sets_client_next_id?: boolean;
}>;

const ResellerSettingsFormSchema = z.object({
    [SETTING_KEY]: z.boolean(),
});

type ResellerSettingsFormInput = z.infer<typeof ResellerSettingsFormSchema>;

const resellerSettingsFormSchema: FormFieldConfig[] = [
    { type: "switch", name: SETTING_KEY },
];

type ResellerSettingsDialogProps = {
    reseller: Pick<ResellerRow, "id" | "name">;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

type SettingFieldProps = {
    value: boolean;
    pending: boolean;
    onCommit: (nextValue: boolean) => Promise<boolean>;
};

const ResellerSettingField: FC<SettingFieldProps> = ({ value, pending, onCommit }) => {
    const { t } = useTranslation();
    const { setValue, reset } = useFormContext<ResellerSettingsFormInput>();

    useEffect(() => {
        reset({ [SETTING_KEY]: value });
    }, [reset, value]);

    const onValueChange = async (checked: boolean) => {
        const success = await onCommit(checked);
        if (!success) {
            setValue(SETTING_KEY, value, { shouldDirty: false });
        }
    };

    return (
        <div className="rounded-md border p-3 sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm font-medium">
                    {t(`settings.fields.${SETTING_KEY}.label`)}
                </p>
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className="text-sm text-muted-foreground">
                        {value ? t("common.active") : t("common.inactive")}
                    </span>
                    <div className="flex items-center gap-2">
                        {pending && (
                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                        )}
                        <Switch
                            name={SETTING_KEY}
                            className="justify-end"
                            disabled={pending}
                            onValueChange={(checked) => void onValueChange(checked)}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

export const ResellerSettingsDialog: FC<ResellerSettingsDialogProps> = ({
    reseller,
    open,
    onOpenChange,
}) => {
    const { t } = useTranslation();
    const resellerUuid = reseller.id ?? "";
    const { data: settingsResponse, isLoading } = useApiQuery<ResellerSettingsResponse>({
        queryKey: ["settings", "reseller", resellerUuid],
        url: "company/settings",
        params: { reseller_uuid: resellerUuid },
        pagination: false,
        enabled: open && resellerUuid !== "",
    });
    const remoteSettings = settingsResponse?.data?.settings as Record<string, unknown> | undefined;
    const remoteValue = Boolean(
        readSetting(SETTING_KEY, remoteSettings?.[SETTING_KEY])
    );
    const remoteHour = clientAutoInactiveTimeSetting(remoteSettings?.[TIME_KEY]);
    const remoteNextId = readSetting(NEXT_ID_KEY, remoteSettings?.[NEXT_ID_KEY]);
    const remotePrefix = readSetting(PREFIX_KEY, remoteSettings?.[PREFIX_KEY]);
    const resellerSetsNextId = settingsResponse?.data?.reseller_sets_client_next_id === true;
    const [syncedValue, setSyncedValue] = useState(false);
    const [syncedHour, setSyncedHour] = useState<number>(remoteHour);
    const [pending, setPending] = useState(false);
    const [hourPending, setHourPending] = useState(false);
    const [syncedNextId, setSyncedNextId] = useState<SettingValue>("");
    const [nextIdPending, setNextIdPending] = useState(false);
    const [syncedPrefix, setSyncedPrefix] = useState<SettingValue>("");
    const [prefixPending, setPrefixPending] = useState(false);
    const sidPrefix = useSidPrefixConfirm();

    useEffect(() => {
        if (!settingsResponse) return;
        setSyncedValue(remoteValue);
        setSyncedHour(remoteHour);
        setSyncedNextId(remoteNextId);
        setSyncedPrefix(remotePrefix);
    }, [remoteHour, remoteNextId, remotePrefix, remoteValue, settingsResponse]);

    const { mutateAsync } = useApiMutation<
        unknown,
        { reseller_uuid: string; settings: Record<string, string | number | null>; [extra: string]: unknown }
    >({
        url: "/company/settings",
        method: "POST",
        invalidateKeys: "settings",
    });

    const saveSetting = useCallback(
        async (key: ResellerSettingKey, nextValue: SettingValue, extra?: Record<string, string>) => {
            if (!resellerUuid) return false;

            const payload = {
                ...extra,
                reseller_uuid: resellerUuid,
                ...SettingsPayloadSchema.parse({
                    settings: {
                        [key]: toPayload(key, nextValue),
                    },
                }),
            };

            try {
                await mutateAsync(payload);
                toast.success(t("settings.messages.updated"));
                return true;
            } catch {
                return false;
            }
        },
        [mutateAsync, resellerUuid, t]
    );

    const commitSetting = useCallback(
        async (nextValue: boolean) => {
            setPending(true);
            try {
                const saved = await saveSetting(SETTING_KEY, nextValue);
                if (saved) setSyncedValue(nextValue);
                return saved;
            } finally {
                setPending(false);
            }
        },
        [saveSetting]
    );

    const commitHour = useCallback(
        async (nextValue: SettingValue) => {
            setHourPending(true);
            try {
                const saved = await saveSetting(TIME_KEY, nextValue);
                if (saved) setSyncedHour(clientAutoInactiveTimeSetting(nextValue));
                return saved;
            } finally {
                setHourPending(false);
            }
        },
        [saveSetting]
    );

    const commitNextId = useCallback(
        async (nextValue: SettingValue) => {
            setNextIdPending(true);
            try {
                const saved = await saveSetting(NEXT_ID_KEY, nextValue);
                if (saved) setSyncedNextId(String(nextValue ?? "").trim());
                return saved;
            } finally {
                setNextIdPending(false);
            }
        },
        [saveSetting]
    );

    const { confirmApply } = sidPrefix;
    const commitPrefix = useCallback(
        async (nextValue: SettingValue) => {
            // Saved only after the user says which clients the prefix applies to.
            const apply = await confirmApply(nextValue);
            if (apply === null) return false;

            setPrefixPending(true);
            try {
                const saved = await saveSetting(PREFIX_KEY, nextValue, { [SID_PREFIX_APPLY_FIELD]: apply });
                if (saved) setSyncedPrefix(String(nextValue ?? "").trim());
                return saved;
            } finally {
                setPrefixPending(false);
            }
        },
        [confirmApply, saveSetting]
    );

    return (
        <MyDialog
            open={open}
            onOpenChange={onOpenChange}
            size="md"
            title="reseller.settings.title"
        >
            <div className="space-y-4">
                <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
                    <p className="font-medium">{reseller.name}</p>
                </div>
                {open ? (
                    <FormBuilder
                        key={String(reseller.id ?? reseller.name)}
                        formSchema={resellerSettingsFormSchema}
                        grids={1}
                        data={{ [SETTING_KEY]: syncedValue }}
                        api="/company/settings"
                        mode="create"
                        schema={ResellerSettingsFormSchema}
                        method="POST"
                        queryKey="settings"
                        actionButton={false}
                    >
                        {() => (
                            <ResellerSettingField
                                value={syncedValue}
                                pending={pending || isLoading}
                                onCommit={commitSetting}
                            />
                        )}
                    </FormBuilder>
                ) : null}
                <div className="rounded-md border p-3 sm:p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm font-medium">
                            {t(`settings.fields.${TIME_KEY}.label`)}
                        </p>
                        {/* Always shown, so the dialog keeps its height; it only applies while the switch is on. */}
                        <SettingControl
                            settingKey={TIME_KEY}
                            field={fieldOf(TIME_KEY)}
                            value={syncedHour}
                            saving={hourPending}
                            disabled={isLoading || pending || !syncedValue}
                            save={commitHour}
                        />
                    </div>
                </div>
                {/* Shown while loading too, so the dialog does not grow; gone once the reseller is known to set its own. */}
                {!resellerSetsNextId &&
                    (
                        [
                            { key: NEXT_ID_KEY, value: syncedNextId, saving: nextIdPending, save: commitNextId },
                            { key: PREFIX_KEY, value: syncedPrefix, saving: prefixPending, save: commitPrefix },
                        ] as const
                    ).map((row) => (
                        <div key={row.key} className="rounded-md border p-3 sm:p-4">
                            <div className="flex min-h-9 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-1">
                                    <p className="text-sm font-medium">{t(settingLabelKey(row.key))}</p>
                                    <SettingInfo label={t(settingLabelKey(row.key))} parts={fieldOf(row.key).info ?? []} />
                                </div>
                                <SettingControl
                                    settingKey={row.key}
                                    field={fieldOf(row.key)}
                                    value={row.value}
                                    saving={row.saving}
                                    disabled={isLoading}
                                    save={row.save}
                                />
                            </div>
                        </div>
                    ))}
                {sidPrefix.dialog}
            </div>
        </MyDialog>
    );
};

export default ResellerSettingsDialog;
