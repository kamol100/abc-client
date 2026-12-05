import { FC } from "react";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import FormTrigger from "@/components/form-trigger";
import {
  DeviceTypeFormSchema,
  type DeviceTypeRow,
} from "./device-type-type";
import DeviceTypeFormFieldSchema from "./device-type-form-schema";

type Props = {
  mode?: "create" | "edit";
  api?: string;
  method?: "GET" | "POST" | "PUT";
  data?: Partial<DeviceTypeRow> & { id?: number };
  /** Controlled (e.g. from a row action): no trigger button of its own. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

const DeviceTypeForm: FC<Props> = ({
  mode = "create",
  api = "/device-types",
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
          ? "device_type.create_title"
          : "device_type.edit_title"
      }
      trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
      open={open}
      onOpenChange={onOpenChange}
    >
      <FormBuilder
        formSchema={DeviceTypeFormFieldSchema()}
        grids={1}
        data={data}
        api={api}
        mode={mode}
        schema={DeviceTypeFormSchema}
        method={method}
        queryKey="device-types"
      />
    </MyDialog>
  );
};

export default DeviceTypeForm;
