"use client";

import { Trash2 } from "lucide-react";
import { DeleteModal, type DeleteModalProps } from "@/components/delete-modal";
import type { RowAction } from "@/components/data-table/row-actions/row-actions";

type DeleteRowActionOptions = Omit<DeleteModalProps, "open" | "onOpenChange" | "children" | "tooltip" | "tooltipPlacement"> & {
  /** Menu text / tooltip. Default "common.delete". */
  label?: string;
  permitted?: boolean;
  visible?: boolean;
};

/** The usual "Delete" row action: confirm dialog, DELETE request, list refresh. */
export function deleteRowAction({ label = "common.delete", permitted, visible, ...modal }: DeleteRowActionOptions): RowAction {
  return {
    key: "delete",
    label,
    icon: Trash2,
    danger: true,
    permitted,
    visible,
    dialog: (state) => <DeleteModal {...modal} {...state} />,
  };
}
