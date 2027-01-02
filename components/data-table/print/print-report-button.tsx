"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import type { Table } from "@tanstack/react-table";
import { Printer } from "lucide-react";
import type { FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { MyButton } from "@/components/my-button";
import type { FieldConfig } from "@/components/form-builder/types";
import type { PrintReportConfig } from "@/components/data-table/print/print-report-types";

// The dialog (dnd, preview, filters) loads only when someone presses Print.
const PrintReportDialog = dynamic(() => import("@/components/data-table/print/print-report-dialog"), {
  ssr: false,
});

type PrintReportButtonProps<TData> = {
  /**
   * The list table: Print starts with the columns it shows. Without one, the screen shows a
   * fixed table, so every column with a `listColumn` starts ticked.
   */
  table?: Table<TData>;
  config: PrintReportConfig<unknown>;
  filterSchema: FieldConfig[];
  /** The list's filter values at the moment Print is pressed. */
  getFilterValues: () => FieldValues;
};

/**
 * The Print button: the toolbar's (`features.print`), or a page's own for a report that is
 * not a list table. Each press opens the dialog afresh from the current state.
 */
export function PrintReportButton<TData>({ table, config, filterSchema, getFilterValues }: PrintReportButtonProps<TData>) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  // A new key each press: the dialog starts again from the list's filters and columns.
  const [session, setSession] = useState<{ key: number; filters: FieldValues } | null>(null);

  const isListVisible = (listColumn: string) => {
    if (!table) return true;
    const column = table
      .getAllLeafColumns()
      .find(
        (item) =>
          item.id === listColumn ||
          ("accessorKey" in item.columnDef && item.columnDef.accessorKey === listColumn),
      );
    return column ? column.getIsVisible() : false;
  };

  const openDialog = () => {
    setSession((previous) => ({ key: (previous?.key ?? 0) + 1, filters: { ...getFilterValues() } }));
    setOpen(true);
  };

  const label = t("data_table.print.print");

  return (
    <>
      <MyButton size="icon" variant="outline" className="shrink-0" onClick={openDialog} aria-label={label} title={label}>
        <Printer className="h-4 w-4" />
      </MyButton>
      {session && (
        <PrintReportDialog
          key={session.key}
          config={config}
          filterSchema={filterSchema}
          initialFilters={session.filters}
          isListVisible={isListVisible}
          open={open}
          onOpenChange={setOpen}
        />
      )}
    </>
  );
}
