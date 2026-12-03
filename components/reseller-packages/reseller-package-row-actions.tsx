"use client";

import { FC } from "react";
import { Row } from "@tanstack/react-table";
import { Eye } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePermissions, useProfile } from "@/context/app-provider";
import MyButton from "@/components/my-button";
import { DeleteModal } from "@/components/delete-modal";
import ResellerPackageForm from "@/components/reseller-packages/reseller-package-form";
import { ResellerPackageRow } from "@/components/reseller-packages/reseller-package-type";

type Props = {
  row: Row<ResellerPackageRow>;
};

const ResellerPackageRowActions: FC<Props> = ({ row }) => {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const { profile } = useProfile();
  const item = row.original;

  const canView = hasPermission("packages.show") || hasPermission("packages.access");
  const canEdit = hasPermission("packages.edit");
  // A reseller never deletes a package, also not one given to it; the API refuses it too.
  const canDelete = !profile?.reseller && hasPermission("packages.delete");

  return (
    <div className="flex items-center justify-end gap-2 mr-3">
      {canView && (
        <MyButton
          variant="outline"
          size="icon"
          className="h-8 w-8"
          url={`/reseller-packages/view/${item.id}`}
          aria-label={t("common.view")}
        >
          <Eye className="h-4 w-4" />
        </MyButton>
      )}

      {canEdit && (
        <ResellerPackageForm
          mode="edit"
          data={{ id: item.id, is_reseller_package: item.is_reseller_package }}
          api="/packages"
          method="PUT"
        />
      )}

      {canDelete && (
        <DeleteModal
          api_url={`/packages/${item.id}`}
          keys="packages"
          confirmMessage="package.delete_confirmation"
          buttonText="common.confirm_delete"
        />
      )}
    </div>
  );
};

export default ResellerPackageRowActions;
