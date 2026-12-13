"use client";

import { useContext, useMemo, type ReactNode } from "react";
import { useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import InputField from "@/components/form/input-field";
import { FieldOptionsContext, FieldOptionsProvider, useFieldId } from "@/components/form-builder/fields/field-shell";
import type { FieldArrayRenderProps, FieldArrayRow } from "@/components/form-builder/types";
import MyButton from "@/components/my-button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type SlabValues = { max_clients?: unknown; monthly_price?: unknown };

/** One grid for the header and every row, so the columns line up. */
const COLUMNS = "md:grid-cols-[2.5rem_repeat(4,minmax(0,1fr))_2.75rem]";

const READ_ONLY = "bg-muted text-muted-foreground";

/** A typed number, or null while the box is empty. */
const typed = (value: unknown): number | null => {
  if (value === "" || value === null || value === undefined) {
    return null;
  }
  const number = Number(value);

  return Number.isFinite(number) ? number : null;
};

/** A table cell: its name sits above it on a phone, and is read by screen readers on a desktop. */
function SlabCell({ name, label, children }: { name: string; label: string; children: ReactNode }) {
  const id = useFieldId(name);

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground md:sr-only">
        {label}
      </label>
      {children}
    </div>
  );
}

type SlabRowProps = {
  row: FieldArrayRow;
  /** The first client count of this slab; null while the slab above has no limit typed. */
  from: number | null;
  monthly: number | null;
  /** The last slab, while the plan has no upper limit: its limit is not typed. */
  openEnded: boolean;
  yearlyMode: string;
  canRemove: boolean;
};

function SlabRow({ row, from, monthly, openEnded, yearlyMode, canRemove }: SlabRowProps) {
  const { t } = useTranslation();
  const number = row.index + 1;
  const fromId = useFieldId(`${row.path}.min_clients`);
  const upToId = useFieldId(`${row.path}.max_clients`);
  const yearlyId = useFieldId(`${row.path}.yearly_price`);
  const removeLabel = t("subscription.plan.editor.slab.remove", { index: number });
  const tenMonths = yearlyMode === "ten_months";

  return (
    <div className={cn("grid grid-cols-2 gap-x-3 gap-y-1 border-b px-3 pb-1 pt-3 last:border-b-0 md:items-start", COLUMNS)}>
      <div className="col-span-2 flex items-center justify-between md:hidden">
        <p className="text-sm font-semibold">{t("subscription.plan.slab.row", { index: number })}</p>
        <MyButton
          type="button"
          action="delete"
          variant="outline"
          size="sm"
          onClick={row.remove}
          disabled={!canRemove}
          aria-label={removeLabel}
        />
      </div>
      <p className="hidden h-9 items-center text-sm font-semibold md:flex">{number}</p>

      <SlabCell name={`${row.path}.min_clients`} label={t("subscription.plan.editor.slab.from")}>
        <Input id={fromId} readOnly tabIndex={-1} value={from === null ? "" : from.toLocaleString()} className={READ_ONLY} />
      </SlabCell>

      <SlabCell name={`${row.path}.max_clients`} label={t("subscription.plan.slab.max_clients")}>
        {openEnded ? (
          <Input
            id={upToId}
            readOnly
            tabIndex={-1}
            value={t("subscription.plan.editor.after_last.unlimited")}
            className={READ_ONLY}
          />
        ) : (
          row.field("max_clients")
        )}
      </SlabCell>

      <SlabCell name={`${row.path}.monthly_price`} label={t("subscription.plan.editor.slab.monthly")}>
        {row.field("monthly_price")}
      </SlabCell>

      <SlabCell name={`${row.path}.yearly_price`} label={t("subscription.plan.editor.slab.yearly")}>
        {yearlyMode === "none" ? (
          <Input id={yearlyId} readOnly tabIndex={-1} value="—" className={READ_ONLY} />
        ) : (
          <InputField
            type="number"
            name={`${row.path}.yearly_price`}
            // Left empty, the yearly rule decides: the box shows what that comes to.
            placeholder={
              tenMonths
                ? monthly === null
                  ? "subscription.plan.slab.yearly_auto"
                  : String(monthly * 10)
                : "subscription.plan.slab.yearly_price"
            }
          />
        )}
      </SlabCell>

      <div className="hidden md:flex md:justify-end">
        <MyButton
          type="button"
          action="delete"
          variant="outline"
          onClick={row.remove}
          disabled={!canRemove}
          aria-label={removeLabel}
        />
      </div>
    </div>
  );
}

type Props = FieldArrayRenderProps & {
  /** Drawn under the table, at the left edge: the "After the last slab" choice. */
  controls?: ReactNode;
};

/**
 * The plan's client slabs as a table. "From" fills itself from the slab above, so slabs never
 * overlap or leave a gap. The yearly price follows the plan's yearly rule unless one is typed.
 */
export default function PlanSlabRows({ rows, addRow, canAppend, canRemove, controls }: Props) {
  const { t } = useTranslation();
  const slabs = (useWatch({ name: "slabs" }) ?? []) as SlabValues[];
  const yearlyMode = String(useWatch({ name: "yearly_mode" }) ?? "ten_months");
  const noUpperLimit = useWatch({ name: "after_last_slab" }) !== "contact";

  // The rows keep room for an error line under each box. The choice under the table must not:
  // that empty line would lift its box above the Add button beside it.
  const rowOptions = useContext(FieldOptionsContext);
  const controlOptions = useMemo(() => ({ ...rowOptions, reserveErrorSpace: false }), [rowOptions]);

  const fromOf = (index: number): number | null => {
    if (index === 0) {
      return 0;
    }
    const above = typed(slabs[index - 1]?.max_clients);

    return above === null ? null : above + 1;
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border">
        <div
          className={cn(
            "hidden gap-x-3 border-b bg-muted/50 px-3 py-2.5 text-sm font-medium text-muted-foreground md:grid",
            COLUMNS
          )}
        >
          <span>{t("subscription.plan.editor.slab.number")}</span>
          <span>{t("subscription.plan.editor.slab.from")}</span>
          <span>{t("subscription.plan.slab.max_clients")}</span>
          <span>{t("subscription.plan.editor.slab.monthly")}</span>
          <span>{t("subscription.plan.editor.slab.yearly")}</span>
          <span className="sr-only">{t("common.actions")}</span>
        </div>
        {rows.map((row) => (
          <SlabRow
            key={row.key}
            row={row}
            from={fromOf(row.index)}
            monthly={typed(slabs[row.index]?.monthly_price)}
            openEnded={noUpperLimit && row.index === rows.length - 1}
            yearlyMode={yearlyMode}
            canRemove={canRemove}
          />
        ))}
      </div>

      {/* One line: the choice at the left edge, Add slab at the right edge, both resting on the same bottom line. */}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        {controls ? (
          <div className="w-full sm:w-64">
            <FieldOptionsProvider value={controlOptions}>{controls}</FieldOptionsProvider>
          </div>
        ) : null}
        <MyButton
          type="button"
          action="add"
          variant="outline"
          size="default"
          className="ml-auto h-9 border-dashed"
          onClick={addRow}
          disabled={!canAppend}
          title="subscription.plan.slab.add"
        />
      </div>
      <p className="text-xs text-muted-foreground">{t("subscription.plan.editor.slab.from_hint")}</p>
    </div>
  );
}
