"use client";

import type { FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useSelectOptions } from "@/components/controls/use-select-options";
import type { DropdownFieldConfig, FieldConfig } from "@/components/form-builder/types";
import { printDateRangeOf } from "@/components/data-table/print/print-date-presets";
import { formatPrintDate } from "@/components/data-table/print/print-format";

function hasValue(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

/** A dropdown's chosen option names, from the same options (and cache) the filter uses. */
function DropdownValue({ field, value }: { field: DropdownFieldConfig; value: unknown }) {
  const { t } = useTranslation();
  const { options } = useSelectOptions({
    name: field.name,
    api: field.api,
    staticOptions: field.options,
    optionValueKey: field.valueMapping?.idKey,
    optionLabelKey: field.valueMapping?.labelKey,
    formatLabel: field.valueMapping?.formatLabel,
  });
  const values = Array.isArray(value) ? value : [value];
  const names = values.map((item) => {
    const option = options.find((entry) => String(entry.value) === String(item));
    return option ? t(option.label) : String(item);
  });
  return <>{names.join(", ")}</>;
}

function SummaryValue({ field, value }: { field: FieldConfig; value: unknown }) {
  if (field.type === "dropdown") return <DropdownValue field={field} value={value} />;
  if (field.type === "date" || field.type === "dateRange") {
    const range = printDateRangeOf(value instanceof Date ? { from: value } : value);
    if (!range) return null;
    const from = formatPrintDate(range.from);
    const to = formatPrintDate(range.to);
    return <>{from === to ? from : `${from} – ${to}`}</>;
  }
  if (typeof value === "string" || typeof value === "number") return <>{String(value)}</>;
  return null;
}

/**
 * "Fund: Cash · Status: Approved": the filters a report was made with, as the person chose
 * them. The date field is left out (the header shows the period); "Filters: None" when
 * nothing else is set.
 */
export function PrintFilterSummary({
  schema,
  values,
  dateField,
}: {
  schema: FieldConfig[];
  values: FieldValues;
  dateField?: string;
}) {
  const { t } = useTranslation();
  const set = schema.filter((field) => field.name !== dateField && hasValue(values[field.name]));

  return (
    <p className="flex flex-wrap gap-x-4 gap-y-0.5 text-foreground/80">
      {set.length === 0 ? (
        <span>
          <span className="text-muted-foreground">{t("data_table.print.filters")}:</span>{" "}
          <b className="font-semibold">{t("data_table.print.no_filters")}</b>
        </span>
      ) : (
        set.map((field) => (
          <span key={field.name}>
            <span className="text-muted-foreground">{t(field.label?.labelText ?? field.placeholder ?? field.name)}:</span>{" "}
            <b className="font-semibold">
              <SummaryValue field={field} value={values[field.name]} />
            </b>
          </span>
        ))
      )}
    </p>
  );
}
