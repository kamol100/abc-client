"use client";

import { FC } from "react";
import { Row } from "@tanstack/react-table";
import { Edit, Eye } from "lucide-react";
import { usePermissions, useProfile } from "@/context/app-provider";
import ResellerPackageForm from "@/components/reseller-packages/reseller-package-form";
import { ResellerPackageRow } from "@/components/reseller-packages/reseller-package-type";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";

type Props = {
  row: Row<ResellerPackageRow>;
};

/** A reseller package row's actions: icons or a ⋯ menu (⚙ → Row actions on the reseller packages list). */
const ResellerPackageRowActions: FC<Props> = ({ row }) => {
  const { hasPermission } = usePermissions();
  const { profile } = useProfile();
  const item = row.original;

  const actions: RowAction[] = [
    {
      key: "view",
      label: "common.view",
      icon: Eye,
      permitted: hasPermission("packages.show") || hasPermission("packages.access"),
      href: `/reseller-packages/view/${item.id}`,
    },
    {
      key: "edit",
      label: "package.edit_title",
      icon: Edit,
      permitted: hasPermission("packages.edit"),
      dialog: (state) => (
        <ResellerPackageForm
          mode="edit"
          data={{ id: item.id, is_reseller_package: item.is_reseller_package }}
          api="/packages"
          method="PUT"
          {...state}
        />
      ),
    },
    // A reseller never deletes a package, also not one given to it; the API refuses it too.
    deleteRowAction({
      permitted: !profile?.reseller && hasPermission("packages.delete"),
      api_url: `/packages/${item.id}`,
      keys: "packages",
      confirmMessage: "package.delete_confirmation",
      buttonText: "common.confirm_delete",
    }),
  ];

  return <RowActions actions={actions} defaultStyle="icons" empty={null} className="mr-3" />;
};

export default ResellerPackageRowActions;
