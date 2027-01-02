"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { AlertTriangle, Loader2, Printer } from "lucide-react";
import { useForm, useWatch, type FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { MyButton } from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { Form } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import FormFilter from "@/components/form-builder/form-filter";
import InputField from "@/components/form/input-field";
import SegmentedField from "@/components/form/segmented-field";
import Switch from "@/components/form/switch";
import { SelectInput } from "@/components/controls/select-input";
import type { FieldConfig } from "@/components/form-builder/types";
import { getSettingString } from "@/components/maps/map-geo";
import { useOptionalSettings, useSafeProfile } from "@/context/app-provider";
import useApiQuery, { type PaginatedApiResponse } from "@/hooks/use-api-query";
import { useFilterForm } from "@/hooks/use-filter-form";
import { listErrorMessage } from "@/components/data-table/list-error";
import { printElement } from "@/lib/print-element";
import { formatMoney } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";
import { PrintColumnList, type PrintColumnItem } from "@/components/data-table/print/print-column-list";
import { PrintFilterSummary } from "@/components/data-table/print/print-filter-summary";
import { PrintReportPaper, type PrintCompany } from "@/components/data-table/print/print-report-paper";
import { buildPrintReport } from "@/components/data-table/print/print-report-build";
import {
  activePrintDatePreset,
  PRINT_DATE_PRESETS,
  printDatePresetRange,
  printDateRangeOf,
} from "@/components/data-table/print/print-date-presets";
import { formatPrintDate, formatPrintDateTime } from "@/components/data-table/print/print-format";
import {
  defaultPrintSettings,
  mergePrintSettings,
  readPrintSettings,
  writePrintSettings,
} from "@/components/data-table/print/print-report-settings";
import {
  SERIAL_COLUMN_ID,
  type PrintOrientation,
  type PrintReportConfig,
  type PrintSettings,
} from "@/components/data-table/print/print-report-types";

export type PrintReportDialogProps = {
  config: PrintReportConfig<unknown>;
  /** The list's filter fields; the dialog shows the same ones. */
  filterSchema: FieldConfig[];
  /** The list's filter values when Print was pressed: the dialog starts from them. */
  initialFilters: FieldValues;
  /** Whether the list table shows a column now (by id or accessorKey). */
  isListVisible: (listColumn: string) => boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type PageOptions = {
  title: string;
  orientation: PrintOrientation;
  showTotals: boolean;
  showFilters: boolean;
  showSignatures: boolean;
};

/** A4 in CSS pixels (96 dpi): the sheet's width on screen. */
const SHEET_WIDTH_PX: Record<PrintOrientation, number> = {
  portrait: (210 * 96) / 25.4,
  landscape: (297 * 96) / 25.4,
};

/**
 * Shows the A4 sheet whole: zoomed down to the preview's width (never up). The scale is set
 * before paint and follows the preview's size, so the sheet does not jump or get cut off.
 */
function FitToWidth({ orientation, children }: { orientation: PrintOrientation; children: ReactNode }) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const fit = () => setScale(Math.min(1, box.clientWidth / SHEET_WIDTH_PX[orientation]));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, [orientation]);

  return (
    <div ref={boxRef} className="w-full">
      {/* The scale comes from the measured width; it can only be set inline. */}
      <div className="mx-auto w-fit shadow-md" style={{ zoom: scale }}>
        {children}
      </div>
    </div>
  );
}

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex min-h-6 items-center gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t(title)}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

/**
 * Print a list: pick the rows (the list's filters, a date preset), the columns (every column
 * the list can print, in any order) and the page, see the A4 preview, then print. It asks the
 * list endpoint for every matching row (`print=1`). Choices are kept per list and account.
 */
export default function PrintReportDialog({
  config,
  filterSchema,
  initialFilters,
  isListVisible,
  open,
  onOpenChange,
}: PrintReportDialogProps) {
  const { t } = useTranslation();
  const profile = useSafeProfile()?.profile ?? null;
  const accountId = profile?.id ?? null;
  const settings = useOptionalSettings();
  const paperRef = useRef<HTMLDivElement | null>(null);

  // ── Saved choices ────────────────────────────────────────────────
  const [initial] = useState<PrintSettings>(() =>
    mergePrintSettings(
      readPrintSettings(config.id, accountId),
      defaultPrintSettings(config.columns, isListVisible),
      config.columns,
    ),
  );
  const [columns, setColumns] = useState(initial.columns);
  const [groupBy, setGroupBy] = useState<string | null>(initial.groupBy);
  const pageForm = useForm<PageOptions>({
    defaultValues: {
      title: t(config.title),
      orientation: initial.orientation,
      showTotals: initial.showTotals,
      showFilters: initial.showFilters,
      showSignatures: initial.showSignatures,
    },
  });
  const page = useWatch({ control: pageForm.control }) as PageOptions;

  useEffect(() => {
    writePrintSettings(config.id, accountId, {
      columns,
      groupBy,
      orientation: page.orientation,
      showTotals: page.showTotals,
      showFilters: page.showFilters,
      showSignatures: page.showSignatures,
    });
  }, [config.id, accountId, columns, groupBy, page.orientation, page.showTotals, page.showFilters, page.showSignatures]);

  // ── Rows: the list's filters, applied as they change ─────────────
  const [query, setQuery] = useState<string | null>(null);
  const filterHook = useFilterForm({
    formSchema: filterSchema,
    setFilter: setQuery,
    defaultValues: initialFilters,
    autoApply: true,
  });
  const { submitFilter } = filterHook;
  useEffect(() => {
    submitFilter(initialFilters);
    // Once, with the list's values; later changes come from the form itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const filterValues = filterHook.form.watch();
  const dateValue = config.dateField ? filterValues[config.dateField] : undefined;
  const activePreset = activePrintDatePreset(dateValue);

  const params = useMemo(() => {
    if (query === null) return null;
    const filter = Object.fromEntries(new URLSearchParams(query));
    return { ...(config.params ? config.params(filter) : filter), print: 1 };
  }, [query, config]);
  const { data, isLoading, isFetching, isError, error, refetch } = useApiQuery<PaginatedApiResponse<unknown>>({
    queryKey: [config.id, "print"],
    url: config.url.replace(/^\//, ""),
    params: params ?? undefined,
    pagination: false,
    enabled: open && params !== null,
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
  const rows = useMemo(
    () => (config.rowsOf ? (data?.data ? config.rowsOf(data.data) : []) : (data?.data?.data ?? [])),
    [data, config],
  );
  const matched = data?.data?.pagination?.total ?? rows.length;
  const truncated = matched > rows.length;

  // ── The report ───────────────────────────────────────────────────
  const visibleIds = columns.filter((column) => column.visible).map((column) => column.id);
  const report = useMemo(
    () => buildPrintReport({ rows, columns: config.columns, visibleIds, groupBy, t }),
    // visibleIds is rebuilt each render; its joined ids are the real dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, config.columns, visibleIds.join(","), groupBy, t],
  );
  const moneyLabels = useMemo(
    () => Object.fromEntries(config.columns.filter((column) => column.money).map((column) => [column.id, column.label])),
    [config.columns],
  );
  // The footer total: the report's own choice if printed, else the first money column being
  // printed, else the first the list has.
  const footerMoney =
    report.columns.find((column) => column.money && column.id === config.footerTotal) ??
    report.columns.find((column) => column.money) ??
    config.columns.find((column) => column.money);

  const columnItems: PrintColumnItem[] = useMemo(
    () => [
      { id: SERIAL_COLUMN_ID, label: "data_table.print.serial", extra: false },
      ...config.columns.map((column) => ({ id: column.id, label: column.label, extra: !column.listColumn })),
    ],
    [config.columns],
  );
  const groupOptions = config.columns
    .filter((column) => column.groupable)
    .map((column) => ({ value: column.id, label: column.label }));

  const source = (settings ?? {}) as Record<string, unknown>;
  const company: PrintCompany = {
    name: getSettingString(source, ["company"]) ?? "",
    address: getSettingString(source, ["company_address", "address"]),
    phone: getSettingString(source, ["company_phone", "phone"]),
    logo: getSettingString(source, ["logo"]),
  };
  const range = printDateRangeOf(dateValue);
  const period = config.dateField
    ? range
      ? `${formatPrintDate(range.from)} – ${formatPrintDate(range.to)}`
      : t("data_table.print.all_dates")
    : null;
  const [printedAt] = useState(() => formatPrintDateTime(new Date()));
  const title = page.title?.trim() || t(config.title);

  const applyPreset = (preset: (typeof PRINT_DATE_PRESETS)[number]) => {
    if (!config.dateField) return;
    filterHook.form.setValue(config.dateField, printDatePresetRange(preset));
    filterHook.triggerSubmit();
  };

  const print = () => {
    if (paperRef.current) printElement(paperRef.current, title);
  };

  const loadError = isError ? listErrorMessage(error) : null;
  const canPrint = !isLoading && !isError && report.rowCount > 0 && report.columns.length > 0;

  return (
    <MyDialog
      size="fullscreen"
      title={config.title}
      description="data_table.print.description"
      open={open}
      onOpenChange={onOpenChange}
      contentClassName="h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)]"
      footer={({ close }) => (
        <>
          <div className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted-foreground">
            {isFetching && <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />}
            <span className="truncate">
              {t("data_table.print.footer_rows", { count: report.rowCount })}
              {footerMoney && (
                <>
                  {" · "}
                  {t("data_table.print.total")}{" "}
                  <b className="font-semibold text-foreground tabular-nums">{formatMoney(report.sums[footerMoney.id] ?? 0)}</b>
                </>
              )}
            </span>
          </div>
          <div className="flex shrink-0 gap-2">
            <MyButton type="button" variant="outline" size="default" onClick={close}>
              {t("common.cancel")}
            </MyButton>
            <MyButton type="button" variant="default" size="default" onClick={print} disabled={!canPrint}>
              <Printer className="size-4" />
              {t("data_table.print.print")}
            </MyButton>
          </div>
        </>
      )}
    >
      <div className="flex h-full min-h-0 flex-col gap-4 md:flex-row">
        <aside className="flex shrink-0 flex-col gap-6 md:w-[340px] md:overflow-y-auto md:pr-3">
          {truncated && (
            <p className="flex gap-2 rounded-md border border-warning-foreground/20 bg-warning p-2.5 text-xs text-warning-foreground">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              {t("data_table.print.truncated", { shown: rows.length, total: matched })}
            </p>
          )}

          {config.dateField && (
            <Section title="data_table.print.date">
              <div className="flex flex-wrap gap-1.5">
                {PRINT_DATE_PRESETS.map((preset) => (
                  <MyButton
                    key={preset}
                    type="button"
                    size="sm"
                    variant={activePreset === preset ? "default" : "outline"}
                    className="h-8 rounded-full px-3"
                    aria-pressed={activePreset === preset}
                    onClick={() => applyPreset(preset)}
                  >
                    {t(`data_table.print.preset.${preset}`)}
                  </MyButton>
                ))}
              </div>
            </Section>
          )}

          <Section title="data_table.print.filters">
            <FormFilter
              formSchema={filterSchema}
              formHook={filterHook}
              forceOpen
              hideTrigger
              flush
              idPrefix="print-"
              className="w-full"
              fieldsClassName="grid w-full grid-cols-1 gap-2"
            />
            <p className="text-xs text-muted-foreground">{t("data_table.print.filters_hint")}</p>
          </Section>

          <Section
            title="data_table.print.columns"
            aside={
              <>
                <span className="text-xs text-muted-foreground">
                  {t("data_table.print.columns_shown", { shown: visibleIds.length, total: columns.length })}
                </span>
                <span className="flex-1" />
                <MyButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2"
                  onClick={() => setColumns(columns.map((column) => ({ ...column, visible: true })))}
                >
                  {t("common.all")}
                </MyButton>
                <MyButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2"
                  onClick={() => setColumns(defaultPrintSettings(config.columns, isListVisible).columns)}
                >
                  {t("common.reset")}
                </MyButton>
              </>
            }
          >
            <PrintColumnList items={columnItems} value={columns} onChange={setColumns} />
            <p className="text-xs text-muted-foreground">{t("data_table.print.columns_hint")}</p>
          </Section>

          <Section title="data_table.print.page">
            <Form {...pageForm}>
              <div className="flex flex-col gap-3 pb-2">
                <InputField name="title" label={{ labelText: "data_table.print.report_title" }} />
                <SegmentedField
                  name="orientation"
                  label={{ labelText: "data_table.print.orientation" }}
                  options={[
                    { value: "portrait", label: "data_table.print.portrait" },
                    { value: "landscape", label: "data_table.print.landscape" },
                  ]}
                />
                {groupOptions.length > 0 && (
                  <SelectInput
                    id="print-group-by"
                    label={{ labelText: "data_table.print.group_by" }}
                    placeholder="data_table.print.no_grouping"
                    options={groupOptions}
                    value={groupBy}
                    isClearable
                    isSearchable={false}
                    onChange={(value) => setGroupBy(typeof value === "string" && value ? value : null)}
                  />
                )}
                <Switch name="showTotals" label={{ labelText: "data_table.print.show_totals" }} />
                <Switch name="showFilters" label={{ labelText: "data_table.print.show_filters" }} />
                <Switch name="showSignatures" label={{ labelText: "data_table.print.show_signatures" }} />
              </div>
            </Form>
          </Section>
        </aside>

        <div className="min-h-[60vh] min-w-0 flex-1 overflow-auto rounded-md bg-muted p-4 md:min-h-0">
          {loadError ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
              <p>{t(loadError.key, loadError.params)}</p>
              <MyButton type="button" variant="outline" size="sm" onClick={() => void refetch()}>
                {t("data_table.print.retry")}
              </MyButton>
            </div>
          ) : (
            <FitToWidth orientation={page.orientation}>
              {isLoading ? (
                <div
                  className={cn(
                    "print-paper-surface flex flex-col gap-3 p-[12mm]",
                    page.orientation === "landscape" ? "h-[210mm] w-[297mm]" : "h-[297mm] w-[210mm]",
                  )}
                  aria-busy="true"
                >
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-4 w-1/2" />
                  {Array.from({ length: 12 }, (_, index) => (
                    <Skeleton key={index} className="h-5 w-full" />
                  ))}
                </div>
              ) : (
                <PrintReportPaper
                  ref={paperRef}
                  report={report}
                  moneyLabels={moneyLabels}
                  title={title}
                  period={period}
                  company={company}
                  orientation={page.orientation}
                  showTotals={page.showTotals}
                  showSignatures={page.showSignatures}
                  filters={
                    page.showFilters ? (
                      <PrintFilterSummary schema={filterSchema} values={filterValues} dateField={config.dateField} />
                    ) : null
                  }
                  printedBy={profile?.name ?? ""}
                  printedAt={printedAt}
                />
              )}
            </FitToWidth>
          )}
        </div>
      </div>
    </MyDialog>
  );
}
