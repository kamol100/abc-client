import { arrayMove } from "@dnd-kit/sortable";
import { hostnameHasTenantSubdomain } from "@/lib/helper/helper";

export type PricingRowGroup = "feature" | "addon";

export const PRICING_ROW_GROUPS: PricingRowGroup[] = ["feature", "addon"];

/** One row of the pricing page's comparison table, as GET /pricing-features sends it. */
export type PricingRow = {
  /** The row's uuid; a row added in the editor has a local key until it is saved. */
  id: string;
  label_en: string;
  label_bn: string;
  group: PricingRowGroup;
  is_visible: boolean;
  /** uuids of the plans the row is ticked for. */
  plan_ids: string[];
};

export type PricingPlanColumn = { id: string; name: string };

export type PricingTablePayload = { plans: PricingPlanColumn[]; rows: PricingRow[] };

/** The body of PUT /pricing-features: every row in order; a new row has no id. */
export type PricingTableSave = {
  rows: (Omit<PricingRow, "id"> & { id: string | null })[];
};

const NEW_PREFIX = "new-";

export function newRowKey(): string {
  return `${NEW_PREFIX}${Math.random().toString(36).slice(2, 10)}`;
}

export function isNewRow(row: Pick<PricingRow, "id">): boolean {
  return row.id.startsWith(NEW_PREFIX);
}

/** Features first, then add-ons, each group keeping its order. */
export function orderedRows(rows: PricingRow[]): PricingRow[] {
  return PRICING_ROW_GROUPS.flatMap((group) => rows.filter((row) => row.group === group));
}

export function rowsOf(rows: PricingRow[], group: PricingRowGroup): PricingRow[] {
  return rows.filter((row) => row.group === group);
}

/** Moves a row to where [overId] is, inside its own group only. */
export function moveRow(rows: PricingRow[], activeId: string, overId: string): PricingRow[] {
  const active = rows.find((row) => row.id === activeId);
  const over = rows.find((row) => row.id === overId);
  if (!active || !over || active.group !== over.group || active.id === over.id) return rows;
  const group = rowsOf(rows, active.group);
  const moved = arrayMove(group, group.indexOf(active), group.indexOf(over));
  return PRICING_ROW_GROUPS.flatMap((g) => (g === active.group ? moved : rowsOf(rows, g)));
}

export function toggleTick(rows: PricingRow[], rowId: string, planId: string): PricingRow[] {
  return rows.map((row) => {
    if (row.id !== rowId) return row;
    const ticked = row.plan_ids.includes(planId);
    return { ...row, plan_ids: ticked ? row.plan_ids.filter((id) => id !== planId) : [...row.plan_ids, planId] };
  });
}

function sameRow(a: PricingRow, b: PricingRow, planIds: string[]): boolean {
  const ticks = (row: PricingRow) => planIds.filter((id) => row.plan_ids.includes(id)).join(",");
  return a.label_en === b.label_en && a.label_bn === b.label_bn && a.group === b.group && a.is_visible === b.is_visible && ticks(a) === ticks(b);
}

/**
 * How many rows differ from the saved table: added, deleted, edited, re-ticked or moved within
 * their group. Ticks count only for the columns shown.
 */
export function countChangedRows(draft: PricingRow[], saved: PricingRow[], planIds: string[]): number {
  const savedById = new Map(saved.map((row) => [row.id, row]));
  const draftIds = new Set(draft.map((row) => row.id));
  let changed = saved.filter((row) => !draftIds.has(row.id)).length;
  for (const group of PRICING_ROW_GROUPS) {
    const savedOrder = rowsOf(saved, group).map((row) => row.id).filter((id) => draftIds.has(id));
    const draftOrder = rowsOf(draft, group).map((row) => row.id).filter((id) => savedById.has(id));
    rowsOf(draft, group).forEach((row) => {
      const before = savedById.get(row.id);
      const moved = before !== undefined && savedOrder.indexOf(row.id) !== draftOrder.indexOf(row.id);
      if (!before || moved || !sameRow(row, before, planIds)) changed += 1;
    });
  }
  return changed;
}

export function savePayload(rows: PricingRow[]): PricingTableSave {
  return {
    rows: orderedRows(rows).map((row) => ({
      id: isNewRow(row) ? null : row.id,
      label_en: row.label_en.trim(),
      label_bn: row.label_bn.trim(),
      group: row.group,
      is_visible: row.is_visible,
      plan_ids: row.plan_ids,
    })),
  };
}

/** The row's label in the page's language first, the other language second. */
export function rowLabels(row: Pick<PricingRow, "label_en" | "label_bn">, language: string | undefined): [string, string] {
  return language?.startsWith("bn") ? [row.label_bn, row.label_en] : [row.label_en, row.label_bn];
}

/**
 * The marketing site's pricing page for the address the platform is on: the platform runs on a
 * sub-domain (app.isptik.com), the marketing site on the domain itself (isptik.com).
 */
export function marketingPricingUrl(location: Pick<Location, "protocol" | "hostname" | "port">): string {
  const labels = location.hostname.split(".");
  const host = hostnameHasTenantSubdomain(location.hostname) ? labels.slice(1).join(".") : location.hostname;
  const port = location.port ? `:${location.port}` : "";
  return `${location.protocol}//${host}${port}/pricing`;
}
