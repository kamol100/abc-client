"use client";

import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, GripVertical, X } from "lucide-react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Card from "@/components/card";
import { FormLoader } from "@/components/loader/form-loader";
import MyButton from "@/components/my-button";
import { Switch } from "@/components/ui/switch";
import LoadFailed from "@/components/subscription/load-failed";
import PricingRowForm, { type PricingRowFormValues } from "@/components/subscription/pricing-page/pricing-row-form";
import {
  countChangedRows,
  marketingPricingUrl,
  moveRow,
  newRowKey,
  orderedRows,
  PRICING_ROW_GROUPS,
  rowLabels,
  rowsOf,
  savePayload,
  toggleTick,
  type PricingPlanColumn,
  type PricingRow,
  type PricingRowGroup,
  type PricingTablePayload,
  type PricingTableSave,
} from "@/components/subscription/pricing-page/pricing-rows-type";
import { usePermissions } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { cn } from "@/lib/utils";

const QUERY_KEY = ["pricing-features"];

function SortableRow({ id, label, disabled, children }: { id: string; label: string; disabled: boolean; children: (handle: ReactNode) => ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  const handle = (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      aria-label={label}
      disabled={disabled}
      className="grid size-8 cursor-grab touch-none place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing disabled:cursor-default disabled:opacity-40"
    >
      <GripVertical className="size-4" aria-hidden="true" />
    </button>
  );
  return (
    <tr
      ref={setNodeRef}
      // dnd-kit moves rows with a transform it computes while dragging; it can only be set inline.
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("border-b last:border-b-0", isDragging && "relative z-10 bg-background shadow-md")}
    >
      {children(handle)}
    </tr>
  );
}

function GroupTable({
  group,
  rows,
  plans,
  canEdit,
  onToggle,
  onVisible,
  onEdit,
  onDelete,
}: {
  group: PricingRowGroup;
  rows: PricingRow[];
  plans: PricingPlanColumn[];
  canEdit: boolean;
  onToggle: (rowId: string, planId: string) => void;
  onVisible: (rowId: string, visible: boolean) => void;
  onEdit: (row: PricingRow) => void;
  onDelete: (rowId: string) => void;
}) {
  const { t, i18n } = useTranslation();

  return (
    // shrink-0: in the fixed table layout PageContainer makes the page a flex column that scrolls, and a
    // card with overflow-hidden would otherwise shrink to fit and cut off its last rows.
    <Card className="shrink-0 overflow-hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-4 py-3">
        <h2 className="text-sm font-semibold">
          {t(`pricing_rows.group.${group}`)} <span className="font-normal text-muted-foreground">· {t("pricing_rows.row_count", { count: rows.length })}</span>
        </h2>
        <p className="text-xs text-muted-foreground">{t(`pricing_rows.hint.${group}`)}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="w-12 px-2 py-2 font-medium">
                <span className="sr-only">{t("pricing_rows.order")}</span>
              </th>
              <th scope="col" className="px-3 py-2 text-left font-medium">{t("pricing_rows.row")}</th>
              {plans.map((plan) => (
                <th key={plan.id} scope="col" className="w-28 px-2 py-2 text-center font-medium">{plan.name}</th>
              ))}
              <th scope="col" className="w-20 px-2 py-2 text-center font-medium">{t("pricing_rows.shown")}</th>
              <th scope="col" className="w-24 px-3 py-2 text-right font-medium">{t("pricing_rows.actions")}</th>
            </tr>
          </thead>
          <tbody>
            <SortableContext items={rows.map((row) => row.id)} strategy={verticalListSortingStrategy}>
              {rows.map((row) => {
                const [label, other] = rowLabels(row, i18n.language);
                return (
                  <SortableRow key={row.id} id={row.id} label={t("pricing_rows.drag", { label })} disabled={!canEdit}>
                    {(handle) => (
                      <>
                        <td className="px-2 py-2 text-center">{handle}</td>
                        <th scope="row" className={cn("px-3 py-2 text-left font-normal", !row.is_visible && "opacity-50")}>
                          <span className="block font-medium">{label}</span>
                          <span className="block text-xs text-muted-foreground">{other}</span>
                        </th>
                        {plans.map((plan) => {
                          const on = row.plan_ids.includes(plan.id);
                          return (
                            <td key={plan.id} className="px-2 py-2 text-center">
                              <button
                                type="button"
                                aria-pressed={on}
                                aria-label={t(on ? "pricing_rows.cell_on" : "pricing_rows.cell_off", { plan: plan.name, label })}
                                disabled={!canEdit}
                                onClick={() => onToggle(row.id, plan.id)}
                                className={cn(
                                  "inline-grid size-9 place-items-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                                  on ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-foreground/40",
                                )}
                              >
                                {on ? <Check className="size-4" strokeWidth={2.6} aria-hidden="true" /> : <X className="size-4" aria-hidden="true" />}
                              </button>
                            </td>
                          );
                        })}
                        <td className="px-2 py-2 text-center">
                          <Switch
                            checked={row.is_visible}
                            disabled={!canEdit}
                            aria-label={t("pricing_rows.shown_label", { label })}
                            onCheckedChange={(checked) => onVisible(row.id, checked)}
                          />
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          {canEdit && (
                            <>
                              <MyButton type="button" variant="ghost" size="icon" action="edit" tooltip={t("pricing_rows.edit")} aria-label={t("pricing_rows.edit")} onClick={() => onEdit(row)} />
                              <MyButton type="button" variant="ghost" size="icon" action="delete" className="text-destructive" tooltip={t("pricing_rows.delete")} aria-label={t("pricing_rows.delete")} onClick={() => onDelete(row.id)} />
                            </>
                          )}
                        </td>
                      </>
                    )}
                  </SortableRow>
                );
              })}
            </SortableContext>
            {rows.length === 0 && (
              <tr>
                <td colSpan={plans.length + 4} className="px-3 py-6 text-center text-muted-foreground">{t("pricing_rows.empty_group")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/**
 * The platform's editor for the comparison table on the marketing pricing page. Columns are the
 * plans the page shows; every change stays in a draft until Save sends the whole table.
 */
export default function PricingRowsEditor() {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("pricing-features.edit");
  const queryClient = useQueryClient();
  const dndId = useId();
  const { data, isLoading, isError, refetch } = useApiQuery<ApiResponse<PricingTablePayload>>({
    queryKey: QUERY_KEY,
    url: "pricing-features",
    // Not a list. With pagination the cache key gains { page }, and the save below writes to QUERY_KEY.
    pagination: false,
  });
  const plans = useMemo(() => data?.data?.plans ?? [], [data]);
  const saved = useMemo(() => orderedRows(data?.data?.rows ?? []), [data]);

  // null: nothing edited yet, so the table follows what was saved.
  const [draft, setDraft] = useState<PricingRow[] | null>(null);
  const rows = draft ?? saved;
  const planIds = plans.map((plan) => plan.id);
  const changes = draft ? countChangedRows(draft, saved, planIds) : 0;
  const [justSaved, setJustSaved] = useState(false);
  const [editing, setEditing] = useState<PricingRow | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [pricingUrl, setPricingUrl] = useState("/pricing");
  useEffect(() => setPricingUrl(marketingPricingUrl(window.location)), []);

  const change = (next: PricingRow[]) => {
    setDraft(next);
    setJustSaved(false);
  };

  const save = useApiMutation<PricingTablePayload, PricingTableSave>({
    url: "/pricing-features",
    method: "PUT",
    successMessage: "pricing_rows.saved",
    onSuccess: (response) => {
      queryClient.setQueryData<ApiResponse<PricingTablePayload>>(QUERY_KEY, (old) => (old ? { ...old, data: response } : old));
      setDraft(null);
      setJustSaved(true);
    },
  });

  const sensors = useSensors(
    // A few pixels of movement before a drag starts, so a tap on the handle is not a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over) change(moveRow(rows, String(active.id), String(over.id)));
  };

  const saveRow = (values: PricingRowFormValues) => {
    if (editing) {
      change(orderedRows(rows.map((row) => (row.id === editing.id ? { ...row, ...values } : row))));
    } else {
      change([...rows, { id: newRowKey(), ...values, is_visible: true, plan_ids: [] }]);
    }
  };

  if (isLoading) return <FormLoader />;
  if (isError) return <LoadFailed message="pricing_rows.load_failed" onRetry={() => void refetch()} />;

  const status = changes > 0 ? t("pricing_rows.unsaved", { count: changes }) : justSaved ? t("pricing_rows.saved_note") : t("pricing_rows.no_changes");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 max-w-3xl">
          <h1 className="text-2xl font-bold">{t("pricing_rows.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("pricing_rows.subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={pricingUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ExternalLink className="size-4" aria-hidden="true" />
            {t("pricing_rows.open_pricing")}
          </a>
          {canEdit && (
            <MyButton
              type="button"
              variant="default"
              action="add"
              title="pricing_rows.add_row"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            />
          )}
        </div>
      </div>

      {plans.length === 0 && <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm">{t("pricing_rows.no_plans")}</p>}

      <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        {PRICING_ROW_GROUPS.map((group) => (
          <GroupTable
            key={group}
            group={group}
            rows={rowsOf(rows, group)}
            plans={plans}
            canEdit={canEdit}
            onToggle={(rowId, planId) => change(toggleTick(rows, rowId, planId))}
            onVisible={(rowId, visible) => change(rows.map((row) => (row.id === rowId ? { ...row, is_visible: visible } : row)))}
            onEdit={(row) => {
              setEditing(row);
              setFormOpen(true);
            }}
            onDelete={(rowId) => change(rows.filter((row) => row.id !== rowId))}
          />
        ))}
      </DndContext>

      {canEdit && (
        <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background px-4 py-3 shadow-lg">
          <p aria-live="polite" className={cn("text-sm", changes > 0 ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>{status}</p>
          <div className="flex gap-2">
            <MyButton type="button" variant="outline" action="reset" title="pricing_rows.discard" disabled={changes === 0 || save.isPending} onClick={() => setDraft(null)} />
            <MyButton
              type="button"
              variant="default"
              action="save"
              title="pricing_rows.save"
              loading={save.isPending}
              disabled={changes === 0}
              onClick={() => save.mutate(savePayload(rows))}
            />
          </div>
        </div>
      )}

      <PricingRowForm open={formOpen} onOpenChange={setFormOpen} row={editing} onSave={saveRow} />
    </div>
  );
}
