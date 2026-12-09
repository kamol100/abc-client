import { FC, useMemo } from "react";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import FormTrigger from "@/components/form-trigger";
import ClientPackageFormFieldSchema from "@/components/client-packages/client-package-form-schema";
import {
  ClientPackageFormSchema,
  ClientPackageRow,
} from "@/components/client-packages/client-package-type";
import { useProfile } from "@/context/app-provider";

type Props = {
  mode?: "create" | "edit";
  api?: string;
  method?: "GET" | "POST" | "PUT";
  data?: Partial<ClientPackageRow> & { id?: number };
  /** Controlled (e.g. from a row action): no trigger button of its own. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

const ClientPackageForm: FC<Props> = ({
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
        is_reseller_package: 0,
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
      title={mode === "create" ? "package.create_title_client" : "package.edit_title"}
      trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
      open={open}
      onOpenChange={onOpenChange}
    >
      <FormBuilder
        formSchema={ClientPackageFormFieldSchema({ lockExceptPrice })}
        grids={2}
        data={mergedData}
        api={api}
        mode={mode}
        schema={ClientPackageFormSchema}
        method={method}
        queryKey="packages"
        successMessage={mode === "edit" ? "package.updated" : undefined}
      />
    </MyDialog>
  );
};

export default ClientPackageForm;
