"use client";

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import InvoiceReceipt from "@/components/invoices/invoice-receipt";
import {
    DEFAULT_INVOICE_PRINT_SETTINGS,
    INVOICE_PRINT_BASIC_FLAG_KEYS,
    INVOICE_PRINT_CONTENT_SPACING,
    INVOICE_PRINT_COPIES,
    INVOICE_PRINT_DIVIDERS,
    INVOICE_PRINT_FEED_LINES,
    INVOICE_PRINT_FLAG_KEYS,
    INVOICE_PRINT_FONT_FAMILIES,
    INVOICE_PRINT_FONT_SIZE,
    INVOICE_PRINT_FONT_WEIGHTS,
    INVOICE_PRINT_FONTS,
    INVOICE_PRINT_HEADER_ALIGNS,
    INVOICE_PRINT_LANGUAGES,
    INVOICE_PRINT_LINE_SPACINGS,
    INVOICE_PRINT_LOGO_SIZES,
    INVOICE_PRINT_MODES,
    INVOICE_PRINT_NOTE_MAX,
    INVOICE_PRINT_PAPER_WIDTHS,
    INVOICE_PRINT_SIZE_PERCENT,
    InvoicePrintSettingsSchema,
    type InvoicePrintContentSpacing,
    type InvoicePrintFlagKey,
    type InvoicePrintFontWeight,
    type InvoicePrintMode,
    type InvoicePrintSettings,
} from "@/components/invoices/invoice-print-config";
import type { InvoiceDetail } from "@/components/invoices/invoice-type";
import MyButton from "@/components/my-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { canOpenSettingsPage, SETTINGS_PERMISSIONS } from "@/components/settings/registry/permissions";
import { NoSettingsPermission } from "@/components/settings/ui/settings-panel";
import { usePermissions, useSettings } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { parseApiError } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

const previewPrintedAt = new Date(2026, 10, 2, 18, 17);

const previewInvoice = {
    id: 670,
    trackID: "INV670",
    total_amount: 800,
    discount: 0,
    line_total_discount: 50,
    total_discount: 50,
    after_discount_amount: 750,
    amount_paid: 500,
    amount_due: 250,
    client: {
        id: 1,
        sid: 670,
        name: "Mahi",
        phone: "01711000000",
        pppoe_username: "mahi",
    },
    lines: [
        {
            description: "Monthly package",
            amount: 800,
            quantity: 1,
            total_amount: 800,
            discount: 0,
        },
    ],
} as InvoiceDetail;

/** What the sample client owes on two other unpaid invoices, for the "include invoice due" preview. */
const previewOtherDue = [600, 200];

const sameSettings = (left: InvoicePrintSettings, right: InvoicePrintSettings) =>
    JSON.stringify(left) === JSON.stringify(right);

function fontSizeFromText(value: string, fallback: number): number {
    const parsed = Number(value);
    if (!Number.isInteger(parsed)) return fallback;
    if (parsed < INVOICE_PRINT_FONT_SIZE.min || parsed > INVOICE_PRINT_FONT_SIZE.max) return fallback;
    return parsed;
}

/** The app's brand and text colour swatches. Any other colour is one pick away. */
const ACCENT_PRESETS = ["#000000", "#047857", "#0F766E", "#1D4ED8", "#7C3AED", "#B91C1C", "#C2410C"] as const;
const TEXT_PRESETS = ["#000000", "#1F2937", "#374151", "#1E3A8A"] as const;

const NOTE_KEYS = ["header_note", "thank_you_text", "footer_note"] as const;
type NoteKey = (typeof NOTE_KEYS)[number];

const SIZE_KEYS = ["size_company", "size_totals", "size_footer"] as const;
type SizeKey = (typeof SIZE_KEYS)[number];

/** 50%, 55% … 200%, as the app's sliders step, plus a saved value between the steps. */
function sizeOptions(current: number): number[] {
    const options: number[] = [];
    for (let value = INVOICE_PRINT_SIZE_PERCENT.min; value <= INVOICE_PRINT_SIZE_PERCENT.max; value += INVOICE_PRINT_SIZE_PERCENT.step) {
        options.push(value);
    }
    if (!options.includes(current)) options.push(current);
    return options.sort((left, right) => left - right);
}

function range(min: number, max: number): number[] {
    return Array.from({ length: max - min + 1 }, (_, index) => min + index);
}

function DesignSection({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
            <h2 className="text-sm font-medium text-foreground">{title}</h2>
            {children}
        </section>
    );
}

function ChoiceSelect<T extends string | number>({
    id,
    label,
    value,
    options,
    optionLabel,
    optionClassName,
    optionStyle,
    disabled,
    onChange,
    hint,
}: {
    id: string;
    label: string;
    value: T;
    options: readonly T[];
    optionLabel: (option: T) => string;
    optionClassName?: string;
    optionStyle?: (option: T) => CSSProperties | undefined;
    disabled: boolean;
    onChange: (value: T) => void;
    hint?: string;
}) {
    return (
        <div className="flex flex-col gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Select
                value={String(value)}
                disabled={disabled}
                onValueChange={(next) => {
                    const option = options.find((candidate) => String(candidate) === next);
                    if (option !== undefined) onChange(option);
                }}
            >
                <SelectTrigger id={id} aria-label={label}>
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {options.map((option) => (
                        <SelectItem
                            key={String(option)}
                            value={String(option)}
                            className={optionClassName}
                            style={optionStyle?.(option)}
                        >
                            {optionLabel(option)}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
    );
}

function ColorSetting({
    id,
    label,
    value,
    presets,
    disabled,
    onChange,
    customLabel,
}: {
    id: string;
    label: string;
    value: string;
    presets: readonly string[];
    disabled: boolean;
    onChange: (value: string) => void;
    customLabel: string;
}) {
    const current = value.toUpperCase();
    return (
        <div className="flex flex-col gap-2">
            <Label id={`${id}-label`}>{label}</Label>
            <div className="flex flex-wrap items-center gap-3">
                <RadioGroup
                    value={presets.includes(current) ? current : ""}
                    disabled={disabled}
                    aria-labelledby={`${id}-label`}
                    className="flex flex-row flex-wrap items-center gap-2"
                    onValueChange={onChange}
                >
                    {presets.map((color) => (
                        <RadioGroupItem
                            key={color}
                            value={color}
                            aria-label={color}
                            className="h-7 w-7 border-border data-[state=checked]:ring-2 data-[state=checked]:ring-ring data-[state=checked]:ring-offset-2 data-[state=checked]:ring-offset-background"
                            // The swatch is the colour itself.
                            style={{ backgroundColor: color }}
                        />
                    ))}
                </RadioGroup>
                <Input
                    id={id}
                    type="color"
                    value={current.toLowerCase()}
                    disabled={disabled}
                    aria-label={customLabel}
                    title={customLabel}
                    className="h-8 w-14 cursor-pointer p-1"
                    onChange={(event) => onChange(event.target.value.toUpperCase())}
                />
                <span className="font-mono text-xs text-muted-foreground">{current}</span>
            </div>
        </div>
    );
}

function ReceiptPreview({
    title,
    hint,
    printSettings,
}: {
    title: string;
    hint: string;
    printSettings?: InvoicePrintSettings;
}) {
    return (
        <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-muted/40 p-3">
            <div>
                <h2 className="text-sm font-medium text-foreground">{title}</h2>
                <p className="text-xs text-muted-foreground">{hint}</p>
            </div>
            <div className="overflow-x-auto rounded-md bg-white p-2">
                <InvoiceReceipt
                    invoices={[previewInvoice]}
                    printSettings={printSettings}
                    printedAt={previewPrintedAt}
                    otherDue={printSettings?.include_invoice_due ? previewOtherDue : undefined}
                />
            </div>
        </section>
    );
}

export function InvoicePrintSettingsPage() {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const { settings: companySettings } = useSettings();
    const companyLogo = typeof companySettings?.logo === "string" && companySettings.logo.trim().length > 0
        ? companySettings.logo
        : null;
    const canOpen = canOpenSettingsPage(SETTINGS_PERMISSIONS.invoicePrint, hasPermission);
    const canEdit = canOpen && hasPermission("company-settings.edit");
    const [draft, setDraft] = useState<InvoicePrintSettings>(DEFAULT_INVOICE_PRINT_SETTINGS);
    const [fontSizeText, setFontSizeText] = useState(String(DEFAULT_INVOICE_PRINT_SETTINGS.font_size));
    const [hydrated, setHydrated] = useState(false);

    const { data, isError, error, refetch } = useApiQuery<ApiResponse<InvoicePrintSettings>>({
        queryKey: ["invoice-print-settings"],
        url: "invoice-print-settings",
        pagination: false,
        staleTime: 0,
    });

    const saved = useMemo(() => {
        const parsed = InvoicePrintSettingsSchema.safeParse(data?.data);
        return parsed.success ? parsed.data : null;
    }, [data]);

    useEffect(() => {
        if (!saved || hydrated) return;
        setDraft(saved);
        setFontSizeText(String(saved.font_size));
        setHydrated(true);
    }, [saved, hydrated]);

    const applySaved = (next: unknown) => {
        const parsed = InvoicePrintSettingsSchema.safeParse(next);
        if (!parsed.success) return;
        setDraft(parsed.data);
        setFontSizeText(String(parsed.data.font_size));
        setHydrated(true);
    };

    const saveSettings = useApiMutation<InvoicePrintSettings, InvoicePrintSettings>({
        url: "/invoice-print-settings",
        method: "PUT",
        invalidateKeys: "invoice-print-settings",
        successMessage: "settings.invoice_print.saved",
        onSuccess: applySaved,
    });

    const resetSettings = useApiMutation<InvoicePrintSettings, InvoicePrintSettings>({
        url: "/invoice-print-settings",
        method: "PUT",
        invalidateKeys: "invoice-print-settings",
        successMessage: "settings.invoice_print.reset_done",
        onSuccess: applySaved,
    });

    const previewSettings = useMemo<InvoicePrintSettings>(
        () => ({
            ...draft,
            font_size: fontSizeFromText(fontSizeText, draft.font_size),
        }),
        [draft, fontSizeText],
    );

    const pending = saveSettings.isPending || resetSettings.isPending;
    const dirty = saved ? !sameSettings(previewSettings, saved) : false;

    function setFlag(key: InvoicePrintFlagKey, checked: boolean) {
        setDraft((current) => ({ ...current, [key]: checked }));
    }

    function setDesign<K extends keyof InvoicePrintSettings>(key: K, value: InvoicePrintSettings[K]) {
        setDraft((current) => ({ ...current, [key]: value }));
    }

    const locked = !canEdit || pending;

    function commitFontSize() {
        const fontSize = fontSizeFromText(fontSizeText, draft.font_size);
        setFontSizeText(String(fontSize));
        setDraft((current) => ({ ...current, font_size: fontSize }));
    }

    async function save() {
        try {
            await saveSettings.mutateAsync(previewSettings);
        } catch {
            // The mutation hook shows the error toast.
        }
    }

    async function reset() {
        setDraft(DEFAULT_INVOICE_PRINT_SETTINGS);
        setFontSizeText(String(DEFAULT_INVOICE_PRINT_SETTINGS.font_size));
        try {
            await resetSettings.mutateAsync(DEFAULT_INVOICE_PRINT_SETTINGS);
        } catch {
            if (saved) {
                setDraft(saved);
                setFontSizeText(String(saved.font_size));
            }
        }
    }

    if (!canOpen) return <NoSettingsPermission />;

    if (isError || (data && !saved)) {
        return (
            <div className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                <p>{t(parseApiError(error) || "settings.invoice_print.load_error")}</p>
                <div>
                    <MyButton action="reset" variant="outline" title="common.refresh" onClick={() => void refetch()} />
                </div>
            </div>
        );
    }

    if (!saved || !hydrated) {
        return (
            <div className="flex flex-col gap-4">
                <Skeleton className="h-8 w-64" />
                <Skeleton className="h-40 w-full" />
                <Skeleton className="h-80 w-full" />
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 items-center gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                <div>
                    <h1 className="text-lg font-medium text-foreground">{t("settings.invoice_print.title")}</h1>
                    <p className="text-sm text-muted-foreground">{t("settings.invoice_print.description")}</p>
                </div>
                <RadioGroup
                    value={draft.mode}
                    disabled={!canEdit || pending}
                    aria-label={t("settings.invoice_print.mode_label")}
                    className="flex flex-row flex-wrap items-center justify-center gap-x-4 gap-y-2"
                    onValueChange={(value) => {
                        if (!(INVOICE_PRINT_MODES as readonly string[]).includes(value)) return;
                        setDraft((current) => ({ ...current, mode: value as InvoicePrintMode }));
                    }}
                >
                    {INVOICE_PRINT_MODES.map((mode) => (
                        <label
                            key={mode}
                            htmlFor={`invoice-print-mode-${mode}`}
                            className={cn(
                                "flex cursor-pointer items-center gap-2 text-sm text-foreground",
                                (!canEdit || pending) && "cursor-not-allowed",
                            )}
                        >
                            <RadioGroupItem
                                id={`invoice-print-mode-${mode}`}
                                value={mode}
                                disabled={!canEdit || pending}
                                aria-label={t(`settings.invoice_print.modes.${mode}`)}
                            />
                            {t(`settings.invoice_print.modes.${mode}`)}
                        </label>
                    ))}
                </RadioGroup>
                {canEdit && (
                    <div className="flex items-center justify-end gap-2">
                        <MyButton
                            action="reset"
                            variant="outline"
                            title="settings.invoice_print.reset"
                            loading={resetSettings.isPending}
                            disabled={pending || sameSettings(previewSettings, DEFAULT_INVOICE_PRINT_SETTINGS)}
                            onClick={() => void reset()}
                        />
                        <MyButton
                            action="save"
                            variant="default"
                            title="settings.invoice_print.save"
                            loading={saveSettings.isPending}
                            disabled={pending || !dirty}
                            onClick={() => void save()}
                        />
                    </div>
                )}
            </div>

            <section className="rounded-lg border border-border bg-card p-4">
                <h2 className="text-sm font-medium text-foreground">{t("settings.invoice_print.visibility")}</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {(draft.mode === "basic" ? INVOICE_PRINT_BASIC_FLAG_KEYS : INVOICE_PRINT_FLAG_KEYS).map((key) => (
                        <div key={key} className="flex items-center justify-between gap-3">
                            <div className="flex min-w-0 flex-col gap-1">
                                <Label htmlFor={key}>{t(`settings.invoice_print.flags.${key}`)}</Label>
                                {key === "include_invoice_due" && (
                                    <p className="text-xs text-muted-foreground">
                                        {t("settings.invoice_print.include_invoice_due_hint")}
                                    </p>
                                )}
                            </div>
                            <Switch
                                id={key}
                                checked={draft[key]}
                                disabled={!canEdit || pending}
                                onCheckedChange={(checked) => setFlag(key, checked)}
                                aria-label={t(`settings.invoice_print.flags.${key}`)}
                            />
                        </div>
                    ))}
                </div>
            </section>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <DesignSection title={t("settings.invoice_print.sections.layout_language")}>
                    <ChoiceSelect
                        id="invoice-print-language"
                        label={t("settings.invoice_print.language")}
                        value={draft.language}
                        options={INVOICE_PRINT_LANGUAGES}
                        optionLabel={(language) => t(`settings.invoice_print.language_options.${language}`)}
                        disabled={locked}
                        onChange={(language) => setDesign("language", language)}
                        hint={t("settings.invoice_print.language_hint")}
                    />
                </DesignSection>

                <DesignSection title={t("settings.invoice_print.sections.paper")}>
                    <RadioGroup
                        value={String(draft.paper_width)}
                        disabled={locked}
                        aria-label={t("settings.invoice_print.paper_width")}
                        className="flex flex-row flex-wrap items-center gap-x-4 gap-y-2"
                        onValueChange={(value) => {
                            const width = INVOICE_PRINT_PAPER_WIDTHS.find((option) => String(option) === value);
                            if (width) setDesign("paper_width", width);
                        }}
                    >
                        {INVOICE_PRINT_PAPER_WIDTHS.map((width) => (
                            <label
                                key={width}
                                htmlFor={`invoice-print-paper-${width}`}
                                className={cn(
                                    "flex cursor-pointer items-center gap-2 text-sm text-foreground",
                                    locked && "cursor-not-allowed",
                                )}
                            >
                                <RadioGroupItem
                                    id={`invoice-print-paper-${width}`}
                                    value={String(width)}
                                    disabled={locked}
                                    aria-label={t(`settings.invoice_print.paper_options.${width}`)}
                                />
                                {t(`settings.invoice_print.paper_options.${width}`)}
                            </label>
                        ))}
                    </RadioGroup>
                    <p className="text-xs text-muted-foreground">{t("settings.invoice_print.paper_hint")}</p>
                </DesignSection>

                <DesignSection title={t("settings.invoice_print.sections.font")}>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <ChoiceSelect
                            id="invoice-print-font-family"
                            label={t("settings.invoice_print.font_family")}
                            value={draft.font_family}
                            options={INVOICE_PRINT_FONT_FAMILIES}
                            optionLabel={(family) => INVOICE_PRINT_FONTS[family].name}
                            // Each typeface shows in itself.
                            optionStyle={(family) => ({ fontFamily: `var(${INVOICE_PRINT_FONTS[family].variable})` })}
                            disabled={locked}
                            onChange={(family) => setDesign("font_family", family)}
                        />
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="invoice-print-font-weight">{t("settings.invoice_print.font_weight")}</Label>
                            <Select
                                value={String(draft.font_weight)}
                                disabled={locked}
                                onValueChange={(value) => {
                                    const weight = Number(value);
                                    if (!(INVOICE_PRINT_FONT_WEIGHTS as readonly number[]).includes(weight)) return;
                                    setDraft((current) => ({
                                        ...current,
                                        font_weight: weight as InvoicePrintFontWeight,
                                    }));
                                }}
                            >
                                <SelectTrigger id="invoice-print-font-weight" aria-label={t("settings.invoice_print.font_weight")}>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {INVOICE_PRINT_FONT_WEIGHTS.map((weight) => (
                                        <SelectItem key={weight} value={String(weight)}>
                                            {weight}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </DesignSection>

                <DesignSection title={t("settings.invoice_print.sections.text_size")}>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="invoice-print-font-size">{t("settings.invoice_print.font_size")}</Label>
                            <Input
                                id="invoice-print-font-size"
                                type="number"
                                inputMode="numeric"
                                min={INVOICE_PRINT_FONT_SIZE.min}
                                max={INVOICE_PRINT_FONT_SIZE.max}
                                step={1}
                                value={fontSizeText}
                                disabled={locked}
                                onChange={(event) => setFontSizeText(event.target.value)}
                                onBlur={commitFontSize}
                            />
                            <p className="text-xs text-muted-foreground">
                                {t("settings.invoice_print.font_size_hint", {
                                    min: INVOICE_PRINT_FONT_SIZE.min,
                                    max: INVOICE_PRINT_FONT_SIZE.max,
                                })}
                            </p>
                        </div>
                        {SIZE_KEYS.map((key: SizeKey) => (
                            <ChoiceSelect
                                key={key}
                                id={`invoice-print-${key.replace("_", "-")}`}
                                label={t(`settings.invoice_print.${key}`)}
                                value={draft[key]}
                                options={sizeOptions(draft[key])}
                                optionLabel={(percent) => `${percent}%`}
                                disabled={locked}
                                onChange={(percent) => setDesign(key, percent)}
                            />
                        ))}
                    </div>
                    <p className="text-xs text-muted-foreground">{t("settings.invoice_print.size_hint")}</p>
                </DesignSection>

                <DesignSection title={t("settings.invoice_print.sections.spacing_lines")}>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="flex flex-col gap-2 sm:col-span-2">
                            <Label htmlFor="invoice-print-content-spacing">{t("settings.invoice_print.content_spacing")}</Label>
                            <Select
                                value={draft.content_spacing}
                                disabled={locked}
                                onValueChange={(value) => {
                                    if (!(INVOICE_PRINT_CONTENT_SPACING as readonly string[]).includes(value)) return;
                                    setDraft((current) => ({
                                        ...current,
                                        content_spacing: value as InvoicePrintContentSpacing,
                                    }));
                                }}
                            >
                                <SelectTrigger
                                    id="invoice-print-content-spacing"
                                    aria-label={t("settings.invoice_print.content_spacing")}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {INVOICE_PRINT_CONTENT_SPACING.map((spacing) => (
                                        <SelectItem key={spacing} value={spacing}>
                                            {t(`settings.invoice_print.content_spacing_options.${spacing}`)}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground">
                                {t(`settings.invoice_print.content_spacing_hints.${draft.content_spacing}`)}
                            </p>
                        </div>
                        <ChoiceSelect
                            id="invoice-print-line-spacing"
                            label={t("settings.invoice_print.line_spacing")}
                            value={draft.line_spacing}
                            options={INVOICE_PRINT_LINE_SPACINGS}
                            optionLabel={(spacing) => t(`settings.invoice_print.line_spacing_options.${spacing}`)}
                            disabled={locked}
                            onChange={(spacing) => setDesign("line_spacing", spacing)}
                        />
                        <ChoiceSelect
                            id="invoice-print-divider"
                            label={t("settings.invoice_print.divider")}
                            value={draft.divider}
                            options={INVOICE_PRINT_DIVIDERS}
                            optionLabel={(divider) => t(`settings.invoice_print.divider_options.${divider}`)}
                            disabled={locked}
                            onChange={(divider) => setDesign("divider", divider)}
                        />
                    </div>
                </DesignSection>

                <DesignSection title={t("settings.invoice_print.sections.header_logo")}>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <ChoiceSelect
                            id="invoice-print-header-align"
                            label={t("settings.invoice_print.header_align")}
                            value={draft.header_align}
                            options={INVOICE_PRINT_HEADER_ALIGNS}
                            optionLabel={(align) => t(`settings.invoice_print.header_align_options.${align}`)}
                            disabled={locked}
                            onChange={(align) => setDesign("header_align", align)}
                        />
                        <ChoiceSelect
                            id="invoice-print-logo-size"
                            label={t("settings.invoice_print.logo_size")}
                            value={draft.logo_size}
                            options={INVOICE_PRINT_LOGO_SIZES}
                            optionLabel={(size) => t(`settings.invoice_print.logo_size_options.${size}`)}
                            disabled={locked || !draft.show_logo}
                            onChange={(size) => setDesign("logo_size", size)}
                        />
                        <div className="flex items-center justify-between gap-3 sm:col-span-2">
                            <Label htmlFor="invoice-print-show-logo">{t("settings.invoice_print.show_logo")}</Label>
                            <Switch
                                id="invoice-print-show-logo"
                                checked={draft.show_logo}
                                disabled={locked}
                                onCheckedChange={(checked) => setDesign("show_logo", checked)}
                                aria-label={t("settings.invoice_print.show_logo")}
                            />
                        </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        {t(companyLogo ? "settings.invoice_print.logo_hint" : "settings.invoice_print.logo_missing")}
                    </p>
                </DesignSection>

                <DesignSection title={t("settings.invoice_print.sections.colors")}>
                    <ColorSetting
                        id="invoice-print-accent-color"
                        label={t("settings.invoice_print.accent_color")}
                        value={draft.accent_color}
                        presets={ACCENT_PRESETS}
                        disabled={locked}
                        customLabel={t("settings.invoice_print.custom_color")}
                        onChange={(color) => setDesign("accent_color", color)}
                    />
                    <ColorSetting
                        id="invoice-print-text-color"
                        label={t("settings.invoice_print.text_color")}
                        value={draft.text_color}
                        presets={TEXT_PRESETS}
                        disabled={locked}
                        customLabel={t("settings.invoice_print.custom_color")}
                        onChange={(color) => setDesign("text_color", color)}
                    />
                    <p className="text-xs text-muted-foreground">{t("settings.invoice_print.color_hint")}</p>
                </DesignSection>

                <DesignSection title={t("settings.invoice_print.sections.own_text")}>
                    {NOTE_KEYS.map((key: NoteKey) => (
                        <div key={key} className="flex flex-col gap-2">
                            <Label htmlFor={`invoice-print-${key.replace(/_/g, "-")}`}>
                                {t(`settings.invoice_print.${key}`)}
                            </Label>
                            <Input
                                id={`invoice-print-${key.replace(/_/g, "-")}`}
                                value={draft[key]}
                                maxLength={INVOICE_PRINT_NOTE_MAX}
                                disabled={locked}
                                placeholder={t(
                                    key === "thank_you_text"
                                        ? "invoice.receipt.thank_you"
                                        : `settings.invoice_print.${key}_placeholder`,
                                )}
                                onChange={(event) => setDesign(key, event.target.value)}
                            />
                        </div>
                    ))}
                    <p className="text-xs text-muted-foreground">
                        {t("settings.invoice_print.own_text_hint", { max: INVOICE_PRINT_NOTE_MAX })}
                    </p>
                </DesignSection>

                <DesignSection title={t("settings.invoice_print.sections.printing")}>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <ChoiceSelect
                            id="invoice-print-copies"
                            label={t("settings.invoice_print.copies")}
                            value={draft.copies}
                            options={range(INVOICE_PRINT_COPIES.min, INVOICE_PRINT_COPIES.max)}
                            optionLabel={(count) => t("settings.invoice_print.copies_count", { count })}
                            disabled={locked}
                            onChange={(count) => setDesign("copies", count)}
                        />
                        <ChoiceSelect
                            id="invoice-print-feed-lines"
                            label={t("settings.invoice_print.feed_lines")}
                            value={draft.feed_lines}
                            options={range(INVOICE_PRINT_FEED_LINES.min, INVOICE_PRINT_FEED_LINES.max)}
                            optionLabel={(count) => t("settings.invoice_print.feed_lines_count", { count })}
                            disabled={locked}
                            onChange={(count) => setDesign("feed_lines", count)}
                        />
                    </div>
                    <p className="text-xs text-muted-foreground">{t("settings.invoice_print.feed_lines_hint")}</p>
                </DesignSection>
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <ReceiptPreview
                    title={t("settings.invoice_print.original_preview")}
                    hint={t("settings.invoice_print.original_hint")}
                />
                <ReceiptPreview
                    title={t("settings.invoice_print.custom_preview")}
                    hint={t("settings.invoice_print.custom_hint")}
                    printSettings={previewSettings}
                />
            </div>
        </div>
    );
}
