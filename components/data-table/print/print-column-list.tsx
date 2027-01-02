"use client";

import { useId } from "react";
import { GripVertical } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import type { PrintSettings } from "@/components/data-table/print/print-report-types";

export type PrintColumnItem = {
  id: string;
  /** Translation key. */
  label: string;
  /** Not a column of the list table. */
  extra: boolean;
};

type PrintColumnListProps = {
  items: PrintColumnItem[];
  value: PrintSettings["columns"];
  onChange: (columns: PrintSettings["columns"]) => void;
};

function SortableColumn({
  item,
  visible,
  onToggle,
}: {
  item: PrintColumnItem;
  visible: boolean;
  onToggle: (visible: boolean) => void;
}) {
  const { t } = useTranslation();
  const checkboxId = useId();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });
  const label = t(item.label);

  return (
    <li
      ref={setNodeRef}
      // dnd-kit moves rows with a transform it computes while dragging; it can only be set inline.
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex h-10 items-center gap-2 border-b px-1.5 last:border-b-0",
        isDragging && "relative z-10 bg-background shadow-md",
      )}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={t("data_table.print.move_column", { column: label })}
        className="grid size-7 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
      >
        <GripVertical className="size-4" aria-hidden="true" />
      </button>
      <Checkbox id={checkboxId} checked={visible} onCheckedChange={(checked) => onToggle(checked === true)} />
      <label htmlFor={checkboxId} className="min-w-0 flex-1 cursor-pointer truncate text-sm">
        {label}
      </label>
      {item.extra && (
        <span className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary">
          {t("data_table.print.extra")}
        </span>
      )}
    </li>
  );
}

/** The columns a report can print: tick to print, drag the handle to change the order. */
export function PrintColumnList({ items, value, onChange }: PrintColumnListProps) {
  const dndId = useId();
  const sensors = useSensors(
    // A few pixels of movement before a drag starts, so a tap on the handle is not a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const byId = new Map(items.map((item) => [item.id, item]));

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = value.findIndex((column) => column.id === active.id);
    const to = value.findIndex((column) => column.id === over.id);
    if (from < 0 || to < 0) return;
    onChange(arrayMove(value, from, to));
  };

  return (
    <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={value.map((column) => column.id)} strategy={verticalListSortingStrategy}>
        <ul className="overflow-hidden rounded-md border">
          {value.map((column) => {
            const item = byId.get(column.id);
            if (!item) return null;
            return (
              <SortableColumn
                key={column.id}
                item={item}
                visible={column.visible}
                onToggle={(visible) =>
                  onChange(value.map((entry) => (entry.id === column.id ? { ...entry, visible } : entry)))
                }
              />
            );
          })}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
