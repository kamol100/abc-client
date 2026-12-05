"use client";

import { FC } from "react";
import { Edit } from "lucide-react";
import { usePermissions } from "@/context/app-provider";
import DeviceForm from "@/components/device/device-form";
import { DeviceRow } from "@/components/device/device-type";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";

type Props = {
  device: DeviceRow;
};

/** A device row's actions: icons or a ⋯ menu (⚙ → Row actions on the devices list). */
const DeviceActionsCell: FC<Props> = ({ device }) => {
  const { hasPermission } = usePermissions();

  const actions: RowAction[] = [
    {
      key: "edit",
      label: "device.edit_title",
      icon: Edit,
      permitted: hasPermission("devices.edit"),
      dialog: (state) => (
        <DeviceForm mode="edit" data={{ id: device.id }} api="/devices" method="PUT" {...state} />
      ),
    },
    deleteRowAction({
      permitted: hasPermission("devices.delete"),
      api_url: `/devices/${device.id}`,
      keys: "devices",
      confirmMessage: "device.delete_confirmation",
      buttonText: "common.confirm_delete",
    }),
  ];

  return <RowActions actions={actions} defaultStyle="icons" empty="—" className="mr-3" />;
};

export default DeviceActionsCell;
