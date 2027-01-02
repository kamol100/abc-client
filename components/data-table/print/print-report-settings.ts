import { readAccountStorage, writeAccountStorage } from "@/lib/account-storage";
import {
  SERIAL_COLUMN_ID,
  type PrintColumn,
  type PrintOrientation,
  type PrintSettings,
} from "@/components/data-table/print/print-report-types";

const STORAGE_PREFIX = "data-table:print";

type AccountId = string | number | null | undefined;

export function printSettingsKey(reportId: string): string {
  return `${STORAGE_PREFIX}:${reportId}`;
}

/**
 * The settings a first print starts from: the serial number, then the columns in config
 * order, ticked as the list table shows them (`isListVisible`), extras unticked. More than
 * seven columns start in landscape.
 */
export function defaultPrintSettings<TRow>(
  columns: PrintColumn<TRow>[],
  isListVisible: (listColumn: string) => boolean,
): PrintSettings {
  const list = [
    { id: SERIAL_COLUMN_ID, visible: true },
    ...columns.map((column) => ({
      id: column.id,
      visible: column.listColumn ? isListVisible(column.listColumn) : column.defaultVisible === true,
    })),
  ];
  return {
    columns: list,
    orientation: orientationFor(list.filter((column) => column.visible).length),
    groupBy: null,
    showTotals: true,
    showFilters: true,
    showSignatures: false,
  };
}

export function orientationFor(visibleCount: number): PrintOrientation {
  return visibleCount > 7 ? "landscape" : "portrait";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Saved settings fitted to today's columns: saved order and ticks for columns that still
 * exist, new columns added at the end with their default tick, removed ones dropped.
 * Anything unreadable falls back to the defaults.
 */
export function mergePrintSettings<TRow>(
  saved: unknown,
  defaults: PrintSettings,
  columns: PrintColumn<TRow>[],
): PrintSettings {
  if (!isRecord(saved)) return defaults;

  const known = new Set(defaults.columns.map((column) => column.id));
  const seen = new Set<string>();
  const list: PrintSettings["columns"] = [];
  if (Array.isArray(saved.columns)) {
    for (const item of saved.columns) {
      if (!isRecord(item) || typeof item.id !== "string") continue;
      if (!known.has(item.id) || seen.has(item.id)) continue;
      seen.add(item.id);
      list.push({ id: item.id, visible: item.visible === true });
    }
  }
  for (const column of defaults.columns) {
    if (!seen.has(column.id)) list.push(column);
  }

  const groupable = new Set(columns.filter((column) => column.groupable).map((column) => column.id));
  const groupBy = typeof saved.groupBy === "string" && groupable.has(saved.groupBy) ? saved.groupBy : null;
  const flag = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);

  return {
    columns: list,
    orientation:
      saved.orientation === "portrait" || saved.orientation === "landscape"
        ? saved.orientation
        : defaults.orientation,
    groupBy,
    showTotals: flag(saved.showTotals, defaults.showTotals),
    showFilters: flag(saved.showFilters, defaults.showFilters),
    showSignatures: flag(saved.showSignatures, defaults.showSignatures),
  };
}

export function readPrintSettings(reportId: string, accountId: AccountId): unknown {
  const raw = readAccountStorage(printSettingsKey(reportId), accountId);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export function writePrintSettings(reportId: string, accountId: AccountId, settings: PrintSettings): void {
  writeAccountStorage(printSettingsKey(reportId), accountId, JSON.stringify(settings));
}
