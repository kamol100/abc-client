"use client";

import { FC } from "react";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import FormTrigger from "@/components/form-trigger";
import MikrotikPackageFormFieldSchema from "@/components/mikrotik-packages/mikrotik-package-form-schema";
import {
  MikrotikPackageFormSchema,
  MikrotikPackageRow,
} from "@/components/mikrotik-packages/mikrotik-package-type";

type Props = {
  mode?: "create" | "edit";
  api?: string;
  method?: "GET" | "POST" | "PUT";
  data?: Partial<MikrotikPackageRow> & { id: number };
  /** Controlled (e.g. from a row action): no trigger button of its own. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

const MikrotikPackageForm: FC<Props> = ({
  mode = "create",
  api = "mikrotik-packages",
  method = "POST",
  data = undefined,
  open,
  onOpenChange,
}) => {
  return (
    <MyDialog
      size="xl"
      title={
        mode === "create"
          ? "mikrotik_package.create_title"
          : "mikrotik_package.edit_title"
      }
      trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
      open={open}
      onOpenChange={onOpenChange}
    >
      <FormBuilder
        formSchema={MikrotikPackageFormFieldSchema()}
        grids={1}
        data={data}
        api={api}
        mode={mode}
        schema={MikrotikPackageFormSchema}
        method={method}
        queryKey="mikrotik-packages"
      />
    </MyDialog>
  );
};

export default MikrotikPackageForm;
