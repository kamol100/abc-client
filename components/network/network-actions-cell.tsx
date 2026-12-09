"use client";

import { FC } from "react";
import { Edit } from "lucide-react";
import { usePermissions } from "@/context/app-provider";
import NetworkForm from "@/components/network/network-form";
import { NetworkRow } from "@/components/network/network-type";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";

type Props = {
  network: NetworkRow;
};

/** A network row's actions: icons or a ⋯ menu (⚙ → Row actions on the networks list). */
const NetworkActionsCell: FC<Props> = ({ network }) => {
  const { hasPermission } = usePermissions();

  const actions: RowAction[] = [
    {
      key: "edit",
      label: "network.edit_title",
      icon: Edit,
      permitted: hasPermission("networks.edit"),
      dialog: (state) => (
        <NetworkForm mode="edit" data={{ id: network.id }} api="/networks" method="PUT" {...state} />
      ),
    },
    deleteRowAction({
      permitted: hasPermission("networks.delete"),
      api_url: `/networks/${network.id}`,
      keys: "networks",
      confirmMessage: "network.delete_confirmation",
      buttonText: "common.confirm_delete",
    }),
  ];

  return <RowActions actions={actions} defaultStyle="icons" empty="—" className="mr-3" />;
};

export default NetworkActionsCell;
