"use client";

import { Trash2 } from "lucide-react";
import type { RowAction } from "@/components/data-table/row-actions/row-actions";
import { ChainDeleteModal, type ChainDeleteModalProps } from "@/components/wallets/chain-delete-modal";

type ChainDeleteRowActionOptions = Omit<ChainDeleteModalProps, "open" | "onOpenChange"> & {
  permitted?: boolean;
  visible?: boolean;
};

/**
 * The "Delete" row action of a record that belongs to a payment chain (see ChainDeleteModal).
 * Hidden when the API says the signed-in user may not delete it (`linked.delete_locked`).
 */
export function chainDeleteRowAction({ permitted, visible, ...modal }: ChainDeleteRowActionOptions): RowAction {
  return {
    key: "delete",
    label: "common.delete",
    icon: Trash2,
    danger: true,
    permitted,
    visible: (visible ?? true) && !modal.linked.delete_locked,
    dialog: (state) => <ChainDeleteModal {...modal} {...state} />,
  };
}
