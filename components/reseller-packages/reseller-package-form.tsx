import { FC, useMemo } from "react";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import FormTrigger from "@/components/form-trigger";
import ResellerPackageFormFieldSchema from "@/components/reseller-packages/reseller-package-form-schema";
import {
  ResellerPackageFormSchema,
  ResellerPackageRow,
} from "@/components/reseller-packages/reseller-package-type";
import { useProfile } from "@/context/app-provider";

type Props = {
  mode?: "create" | "edit";
  api?: string;
  method?: "GET" | "POST" | "PUT";
  data?: Partial<ResellerPackageRow> & { id?: number };
  /** Controlled (e.g. from a row action): no trigger button of its own. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

const ResellerPackageForm: FC<Props> = ({
  mode = "create",
  api = "/packages",
  method = "POST",
  data = undefined,
  open,
  onOpenChange,
}) => {
  const { profile } = useProfile();
  const lockExceptPrice = mode === "edit" && !!profile?.reseller;

  const mergedData = useMemo(() => {
    if (mode === "create") {
      return {
        is_reseller_package: 1,
        price: 0,
        buying_price: 0,
        ...data,
      };
    }
    return data;
  }, [data, mode]);

  return (
    <MyDialog
      size="xl"
      title={mode === "create" ? "package.create_title_reseller" : "package.edit_title"}
      trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
      open={open}
      onOpenChange={onOpenChange}
    >
      <FormBuilder
        formSchema={ResellerPackageFormFieldSchema({ lockExceptPrice })}
        grids={2}
        data={mergedData}
        api={api}
        mode={mode}
        schema={ResellerPackageFormSchema}
        method={method}
        queryKey="packages"
        successMessage={mode === "edit" ? "package.updated" : undefined}
      />
    </MyDialog>
  );
};

export default ResellerPackageForm;
