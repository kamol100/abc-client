"use client";

/**
 * Support inbox → Login page support. The platform chooses the WhatsApp numbers, the guest
 * issue types, and whether guests may open tickets or chats. A live preview sits beside the form.
 */
import { type ReactNode } from "react";
import { FormProvider, useFieldArray, useForm, useWatch, type Control } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { ArrowDown, ArrowUp, LifeBuoy, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import Card from "@/components/card";
import MyButton from "@/components/my-button";
import InputField from "@/components/form/input-field";
import TextareaField from "@/components/form/textarea-field";
import Switch from "@/components/form/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { LoginSupportWindow } from "@/components/login-support/login-support-window";
import {
    newId,
    publicView,
    validContactNumber,
    type LoginSupportConfig,
} from "@/components/login-support/login-support-model";
import { SupportHeading, supportPageClass } from "@/components/platform-support/support-ui";
import { SupportRetry } from "@/components/platform-support/support-thread";
import { usePermissions } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { cn } from "@/lib/utils";

const SETTINGS_URL = "platform-support-admin/login-support";

export default function LoginSupportSettings() {
    const { t } = useTranslation();
    const query = useApiQuery<ApiResponse<{ settings: LoginSupportConfig }>>({
        queryKey: ["login-support-settings"],
        url: SETTINGS_URL,
        pagination: false,
    });
    const saved = query.data?.data?.settings;

    if (query.isError && !saved) {
        return (
            <div className={supportPageClass}>
                <SupportHeading icon={LifeBuoy} title={t("login_support.settings.title")} subtitle={t("login_support.settings.intro")} />
                <SupportRetry messageKey="login_support.settings.load_failed" onRetry={() => void query.refetch()} />
            </div>
        );
    }
    if (!saved) return <SettingsSkeleton />;
    // Remount with the server's copy after each save, so "Undo changes" returns to it.
    return <SettingsForm key={JSON.stringify(saved)} saved={saved} />;
}

/** Changes the window would not show: switched on with nothing to offer. */
function offersNothing(values: LoginSupportConfig): boolean {
    if (!values.enabled) return false;
    const contacts = values.contacts.some((contact) => contact.enabled);
    const tickets = values.tickets_enabled && values.types.some((type) => type.ticket);
    const chats = values.chat_enabled && values.types.some((type) => type.chat);
    return !contacts && !tickets && !chats;
}

function SettingsForm({ saved }: { saved: LoginSupportConfig }) {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const canEdit = hasPermission("platform-support-admin.login-support-update");
    const form = useForm<LoginSupportConfig>({ defaultValues: saved });
    const control = form.control as unknown as Control<LoginSupportConfig>;
    const contacts = useFieldArray({ control, name: "contacts", keyName: "key" });
    const types = useFieldArray({ control, name: "types", keyName: "key" });
    const live = useWatch({ control }) as LoginSupportConfig;
    const mutation = useApiMutation<{ settings: LoginSupportConfig }, LoginSupportConfig>({
        url: SETTINGS_URL,
        method: "PUT",
        invalidateKeys: "login-support-settings",
        successMessage: "login_support.settings.saved",
    });

    const save = form.handleSubmit((values) => {
        if (offersNothing(values)) {
            toast.error(t("login_support.settings.nothing_to_show"));
            return;
        }
        mutation.mutate(values);
    });

    return (
        <div className={supportPageClass}>
            <SupportHeading icon={LifeBuoy} title={t("login_support.settings.title")} subtitle={t("login_support.settings.intro")}
                action={canEdit && <>
                    <MyButton type="button" variant="outline" disabled={!form.formState.isDirty || mutation.isPending} onClick={() => form.reset(saved)}>
                        <RotateCcw aria-hidden />{t("login_support.settings.reset")}
                    </MyButton>
                    <MyButton type="submit" form="login-support-settings" variant="default" loading={mutation.isPending}>
                        {!mutation.isPending && <Save aria-hidden />}{t("login_support.settings.save")}
                    </MyButton>
                </>} />

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
                <FormProvider {...form}>
                    <form id="login-support-settings" onSubmit={save} className="flex min-w-0 flex-col gap-4">
                        <fieldset disabled={!canEdit || mutation.isPending} className="contents">
                        <SettingsCard title={t("login_support.settings.window_title")} hint={t("login_support.settings.window_hint")}
                            action={<Switch name="enabled" label={{ labelText: "login_support.settings.show_on_login" }} />}>
                            <div className="rounded-lg border border-border p-3">
                                <Switch name="open_by_default" label={{ labelText: "login_support.settings.open_by_default" }} />
                                <p className="mt-1 text-xs text-muted-foreground">{t("login_support.settings.open_by_default_hint")}</p>
                            </div>
                            <Bilingual name="title" label="login_support.settings.fields.title" />
                            <Bilingual name="welcome" label="login_support.settings.fields.welcome" multiline />
                            <Bilingual name="hours" label="login_support.settings.fields.hours" />
                        </SettingsCard>

                        <SettingsCard title={t("login_support.settings.whatsapp_title")} hint={t("login_support.settings.whatsapp_hint")}
                            action={<MyButton type="button" variant="outline" size="sm"
                                onClick={() => contacts.append({ id: newId("c"), label: { en: "", bn: "" }, number: "", enabled: true })}>
                                <Plus className="size-4" aria-hidden />{t("login_support.settings.add_number")}
                            </MyButton>}>
                            {contacts.fields.length === 0 && <Empty text={t("login_support.settings.no_numbers")} />}
                            <ul className="flex flex-col gap-3">
                                {contacts.fields.map((field, index) => (
                                    <li key={field.key} className="grid grid-cols-1 items-start gap-3 rounded-lg border border-border p-3 md:grid-cols-[1fr_1fr_1.2fr_auto]">
                                        <InputField name={`contacts.${index}.label.en`} label={{ labelText: "login_support.settings.fields.label_en", mandatory: true }}
                                            rules={{ required: t("login_support.settings.required") }} />
                                        <InputField name={`contacts.${index}.label.bn`} label={{ labelText: "login_support.settings.fields.label_bn" }} />
                                        <InputField name={`contacts.${index}.number`} type="tel" placeholder="01XXXXXXXXX"
                                            label={{ labelText: "login_support.settings.fields.whatsapp_number", mandatory: true }}
                                            rules={{ validate: (value: string) => validContactNumber(value) || t("login_support.settings.invalid_number") }} />
                                        <RowTools className="md:pt-7"
                                            toggle={<Switch name={`contacts.${index}.enabled`} label={{ labelText: "login_support.settings.fields.shown" }} />}
                                            onUp={index > 0 ? () => contacts.move(index, index - 1) : undefined}
                                            onDown={index < contacts.fields.length - 1 ? () => contacts.move(index, index + 1) : undefined}
                                            onDelete={() => contacts.remove(index)} />
                                    </li>
                                ))}
                            </ul>
                        </SettingsCard>

                        <SettingsCard title={t("login_support.settings.requests_title")} hint={t("login_support.settings.requests_hint")}>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div className="rounded-lg border border-border p-3">
                                    <Switch name="tickets_enabled" label={{ labelText: "login_support.settings.allow_tickets" }} />
                                    <p className="mt-1 text-xs text-muted-foreground">{t("login_support.settings.allow_tickets_hint")}</p>
                                </div>
                                <div className="rounded-lg border border-border p-3">
                                    <Switch name="chat_enabled" label={{ labelText: "login_support.settings.allow_chat" }} />
                                    <p className="mt-1 text-xs text-muted-foreground">{t("login_support.settings.allow_chat_hint")}</p>
                                </div>
                            </div>
                            <Bilingual name="chat_greeting" label="login_support.settings.fields.chat_greeting" multiline />
                        </SettingsCard>

                        <SettingsCard title={t("login_support.settings.types_title")} hint={t("login_support.settings.types_hint")}
                            action={<MyButton type="button" variant="outline" size="sm"
                                onClick={() => types.append({ id: newId("t"), name: { en: "", bn: "" }, ticket: true, chat: true })}>
                                <Plus className="size-4" aria-hidden />{t("login_support.settings.add_type")}
                            </MyButton>}>
                            {types.fields.length === 0 && <Empty text={t("login_support.settings.no_types")} />}
                            <ul className="flex flex-col gap-3">
                                {types.fields.map((field, index) => (
                                    <li key={field.key} className="grid grid-cols-1 items-start gap-3 rounded-lg border border-border p-3 md:grid-cols-[1fr_1fr_auto]">
                                        <InputField name={`types.${index}.name.en`} label={{ labelText: "login_support.settings.fields.type_en", mandatory: true }}
                                            rules={{ required: t("login_support.settings.required") }} />
                                        <InputField name={`types.${index}.name.bn`} label={{ labelText: "login_support.settings.fields.type_bn" }} />
                                        <RowTools className="md:pt-7"
                                            toggle={<div className="flex items-center gap-4">
                                                <Switch name={`types.${index}.ticket`} label={{ labelText: "login_support.kind.issue" }} />
                                                <Switch name={`types.${index}.chat`} label={{ labelText: "login_support.kind.chat" }} />
                                            </div>}
                                            onUp={index > 0 ? () => types.move(index, index - 1) : undefined}
                                            onDown={index < types.fields.length - 1 ? () => types.move(index, index + 1) : undefined}
                                            onDelete={() => types.remove(index)} />
                                    </li>
                                ))}
                            </ul>
                        </SettingsCard>
                        </fieldset>
                        <p className="text-xs text-muted-foreground">{t("login_support.settings.cache_note")}</p>
                    </form>
                </FormProvider>

                <aside className="min-w-0 xl:sticky xl:top-4 xl:self-start">
                    <div className="mb-2 flex items-baseline justify-between gap-2">
                        <h2 className="text-sm font-semibold">{t("login_support.settings.preview")}</h2>
                        <span className="text-xs text-muted-foreground">{t("login_support.settings.preview_hint")}</span>
                    </div>
                    <div className="relative h-[720px] overflow-hidden rounded-xl border border-border bg-muted">
                        <div className="absolute left-6 top-10 w-56 rounded-lg border border-border bg-card p-4 opacity-60" aria-hidden>
                            <div className="mx-auto mb-4 h-6 w-20 rounded bg-muted-foreground/20" />
                            <div className="mb-2 h-8 rounded bg-muted-foreground/10" />
                            <div className="mb-4 h-8 rounded bg-muted-foreground/10" />
                            <div className="h-8 rounded bg-primary/40" />
                        </div>
                        {live.enabled
                            ? <LoginSupportWindow key={`${live.chat_enabled}-${live.tickets_enabled}`} config={publicView(live)} preview />
                            : <div className="absolute inset-x-6 bottom-6 rounded-lg border border-dashed border-border bg-background/80 p-4 text-center text-sm text-muted-foreground">
                                {t("login_support.settings.preview_off")}
                            </div>}
                    </div>
                </aside>
            </div>
        </div>
    );
}

function SettingsCard({ title, hint, action, children }: { title: string; hint: string; action?: ReactNode; children: ReactNode }) {
    return (
        <Card className="flex flex-col gap-4 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-base font-semibold">{title}</h2>
                    <p className="text-sm text-muted-foreground">{hint}</p>
                </div>
                {action}
            </div>
            {children}
        </Card>
    );
}

function Bilingual({ name, label, multiline = false }: { name: "title" | "welcome" | "hours" | "chat_greeting"; label: string; multiline?: boolean }) {
    const { t } = useTranslation();
    const Field = multiline ? TextareaField : InputField;
    return (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field name={`${name}.en`} label={{ labelText: label, labelTrailing: "login_support.settings.english", mandatory: true }}
                rules={{ required: t("login_support.settings.required") }} />
            <Field name={`${name}.bn`} label={{ labelText: label, labelTrailing: "login_support.settings.bangla" }} />
        </div>
    );
}

function RowTools({ toggle, onUp, onDown, onDelete, className }: {
    toggle: ReactNode;
    onUp?: () => void;
    onDown?: () => void;
    onDelete: () => void;
    className?: string;
}) {
    const { t } = useTranslation();
    return (
        <div className={cn("flex flex-wrap items-center gap-1", className)}>
            <div className="mr-2">{toggle}</div>
            <MyButton type="button" variant="ghost" size="icon" className="size-8" disabled={!onUp} onClick={onUp}
                aria-label={t("login_support.settings.move_up")} tooltip={t("login_support.settings.move_up")}>
                <ArrowUp className="size-4" aria-hidden />
            </MyButton>
            <MyButton type="button" variant="ghost" size="icon" className="size-8" disabled={!onDown} onClick={onDown}
                aria-label={t("login_support.settings.move_down")} tooltip={t("login_support.settings.move_down")}>
                <ArrowDown className="size-4" aria-hidden />
            </MyButton>
            <MyButton type="button" variant="ghost" size="icon" className="size-8 text-destructive hover:text-destructive" onClick={onDelete}
                aria-label={t("login_support.settings.delete")} tooltip={t("login_support.settings.delete")}>
                <Trash2 className="size-4" aria-hidden />
            </MyButton>
        </div>
    );
}

function Empty({ text }: { text: string }) {
    return <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">{text}</p>;
}

function SettingsSkeleton() {
    return (
        <div className={supportPageClass}>
            <div className="space-y-2"><Skeleton className="h-7 w-64" /><Skeleton className="h-4 w-full max-w-xl" /></div>
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
                <div className="flex flex-col gap-4">
                    <Skeleton className="h-[380px] rounded-lg" />
                    <Skeleton className="h-[280px] rounded-lg" />
                </div>
                <Skeleton className="h-[720px] rounded-xl" />
            </div>
        </div>
    );
}
